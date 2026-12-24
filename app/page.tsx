import Header from "@/components/Header";
import Hero from "@/components/Hero";
import LogoStrip from "@/components/LogoStrip";
import Stats from "@/components/Stats";
import Pillars from "@/components/Pillars";
import CaseStudy from "@/components/CaseStudy";
import Framework from "@/components/Framework";
import Engage from "@/components/Engage";
import Community from "@/components/Community";
import Partners from "@/components/Partners";
import Contact from "@/components/Contact";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <LogoStrip />
        <Stats />
        <Pillars />
        <CaseStudy />
        <Framework />
        <Engage />
        <Community />
        <Partners />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
