
import React, { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { usePuterStore } from "~/lib/puter";
import { generateUUID } from "~/lib/utils";
import Navbar from "~/Components/Navbar";
import FileUploader from "~/Components/FileUploader";
import { useNavigate } from "react-router";
import { ClientOnly } from "remix-utils/client-only";

import { prepareInstructions } from "../../constants";

// Remove all PDF.js imports and polyfills from the top level

const Upload = () => {
    const { auth, isLoading, fs, ai, kv } = usePuterStore();
    const navigate = useNavigate();
    const [isProcessing, setIsProcessing] = useState(false);
    const [statusText, setStatusText] = useState("");
    const [file, setFile] = useState<File | null>(null);

    const handleFileSelect = (file: File | null) => {
        setFile(file);
    }

    const handleAnalyze = async ({ companyName, jobTitle, jobDescription, file }: { companyName: string, jobTitle: string, jobDescription: string, file: File }) => {
        setIsProcessing(true);
        setStatusText('Uploading the file...');

        try {
            const uploadedFile = await fs.upload([file]);
            if (!uploadedFile) {
                setStatusText('Error: failed to upload file');
                setIsProcessing(false);
                return;
            }

            setStatusText('Converting to image...');

            // Use client-only PDF conversion
            const imageResult = await convertPdfToImageClient(file);
            if (!imageResult || !imageResult.file) {
                setStatusText('Error: failed to convert pdf to image');
                setIsProcessing(false);
                return;
            }

            setStatusText('Uploading image...');
            const uploadedImage = await fs.upload([imageResult.file]);
            if (!uploadedImage) {
                setStatusText('Error: failed to upload image');
                setIsProcessing(false);
                return;
            }

            setStatusText('Preparing data...');
            const uuid = generateUUID();

            const data = {
                id: uuid,
                resumePath: uploadedFile.path,
                imagePath: uploadedImage.path,
                companyName,
                jobTitle,
                jobDescription,
                feedback: '',
            }

            await kv.set(`resume:${uuid}`, JSON.stringify(data));
            setStatusText('Analyzing...');

            const feedback = await ai.feedback({
                path: uploadedFile.path,

                message: prepareInstructions({ jobTitle, jobDescription })
            });

            if (!feedback) {
                setStatusText('Error: failed to analyze resume');
                setIsProcessing(false);
                return;
            }

            const feedbackText = typeof feedback.message.content === 'string'
                ? feedback.message.content
                : feedback.message.content[0].text;

            data.feedback = JSON.parse(feedbackText);
            await kv.set(`resume:${uuid}`, JSON.stringify(data));
            setStatusText('Analysis complete..., redirecting...');
            console.log(data);
            navigate(`/resume/${uuid}`);

        } catch (error) {
            console.error('Error during analysis:', error);
            setStatusText('Error: Something went wrong during analysis');
            setIsProcessing(false);
        }
    }

    const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        const form = e.currentTarget;
        if (!form) return;
        const formData = new FormData(form);

        const companyName = formData.get('company-name') as string;
        const jobTitle = formData.get('job-title') as string;
        const jobDescription = formData.get('job-description') as string;

        if (!file) return;
        handleAnalyze({ companyName, jobTitle, jobDescription, file });
    };

    return (
        <main className="bg-[url('/images/bg-main.svg')] bg-cover">
            <Navbar />

            <section className="main-section">
                <div className="page-heading">
                    <h1>Smart feedback for your dream job</h1>
                    {isProcessing ? (
                        <>
                            <h2>{statusText}</h2>
                            <img src="/images/resume-scan.gif" className="w-full" />
                        </>
                    ) : (
                        <h2>Drop your resume for an ATS score and improvement tip</h2>
                    )}

                    {!isProcessing && (
                        <form id="upload" onSubmit={handleSubmit} className="flex flex-col gap-4">
                            <div className="form-div">
                                <label htmlFor="company-name">Company name</label>
                                <input
                                    type="text"
                                    name="company-name"
                                    placeholder="Company Name"
                                    id="company-name"
                                    required
                                />
                            </div>

                            <div className="form-div">
                                <label htmlFor="job-title">Job Title</label>
                                <input
                                    type="text"
                                    name="job-title"
                                    placeholder="Job Title"
                                    id="job-title"
                                    required
                                />
                            </div>

                            <div className="form-div">
                                <label htmlFor="job-description">Job Description</label>
                                <textarea
                                    rows={5}
                                    name="job-description"
                                    placeholder="Job Description"
                                    id="job-description"
                                    required
                                />
                            </div>

                            <div className="form-div">
                                <label htmlFor="uploader">Upload Resume</label>
                                <ClientOnly fallback={<div>Loading file uploader...</div>}>
                                    {() => <FileUploader onFileSelect={handleFileSelect} />}
                                </ClientOnly>
                            </div>

                            <button
                                type="submit"
                                className="primary-button"
                                disabled={!file}
                            >
                                Analyse Resume
                            </button>
                        </form>
                    )}
                </div>
            </section>
        </main>
    );
};

// Client-only PDF conversion function
const convertPdfToImageClient = async (file: File) => {
    // This will only be executed in the browser
    return await new Promise((resolve) => {
        import('~/lib/pdf2img').then(({ convertPdfToImage }) => {
            convertPdfToImage(file).then(result => {
                resolve(result);
            }).catch(error => {
                console.error("Error converting PDF:", error);
                resolve(null);
            });
        });
    });
};

export default Upload;
