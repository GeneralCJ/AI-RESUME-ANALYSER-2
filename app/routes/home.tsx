import type { Route } from "./+types/home";
import Navbar from "~/Components/Navbar";
import {resumes} from "../../constants"
import ResumeCard from "~/Components/ResumeCard";
import {usePuterStore} from "~/lib/puter";
import {useLocation, useNavigate} from "react-router";
import {useEffect, useState} from "react";
import resume from "~/routes/resume";






export function meta({}: Route.MetaArgs) {
  return [
    { title: "Resutest" },
    { name: "description", content: "Dream job" },
  ];
}

export default function Home() {
    const { auth ,fs  } = usePuterStore();
    const navigate = useNavigate();
    const [resumeUrl , setResumeUrl] = useState(' ');

    useEffect(() => {
        if (!auth.isAuthenticated) {
            navigate('/auth?next=/');
        }
    }, [auth.isAuthenticated]);

    useEffect(() => {
      const loadResume = async()=>{
        const blob = await fs.read( resumes.imagePath);
        if(!blob) return;
        let url = URL.createObjectURL(blob);
        setResumeUrl( url);
      }
      loadResume();
    }, [resume.imagePath]);



    return <main className="bg-[url('/images/bg-main.svg')] bg-cover">
      <Navbar/>

      <section className="main-section">
          <div className="page-heading py-16">
              <h1>Track your Application & Resume Ratings</h1>
              <h2>Review your submissions and check AI-powered Feedbacks.</h2>
          </div>


      {resumes.length > 0 && (
          <div className="resumes-section">
              {resumes.map((resume) => (
                  <ResumeCard key={resume.id} resume={resume} />
              ))}
          </div>
      )}
      </section>

  </main>
}
