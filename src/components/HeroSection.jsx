import Link from "next/link";
import Image from "next/image";
import { FaLinkedin, FaGithub, FaInstagram, FaFileAlt } from "react-icons/fa";

export default function HeroSection() {
  return (
    <section className="relative min-h-screen flex items-center justify-center px-6 md:px-12 lg:px-16 py-20 overflow-hidden">
      {/* Decorative Illustrations - ini1 & ini3 */}
      <div className="absolute inset-0 pointer-events-none opacity-50 md:opacity-40">
        {/* Left Side - ini1 */}
        <div className="absolute top-1/4 md:top-1/2 md:-translate-y-1/2 left-0 md:left-1 lg:left-10 w-40 md:w-40 lg:w-90 h-40 md:h-40 lg:h-100">
          <div className="relative w-full h-full">
            <Image
              src="/images/activities/ini1.jpg"
              alt="Drone illustration"
              fill
              className="object-contain"
            />
          </div>
        </div>

        {/* Right Side - ini3 */}
        <div className="absolute bottom-1/4 md:top-1/2 md:-translate-y-1/2 right-0 md:right-2 lg:right-10 w-40 md:w-36 lg:w-100 h-40 md:h-36 lg:h-100">
          <div className="relative w-full h-full">
            <Image
              src="/images/activities/ini3.jpg"
              alt="UAV illustration"
              fill
              className="object-contain"
            />
          </div>
        </div>
      </div>

      {/* Main Content - Centered Text */}
      <div className="max-w-5xl mx-auto w-full text-center relative z-10">
        <div className="space-y-6 md:space-y-8">
          {/* Greeting */}
          <div className="space-y-4">
            <h1 className="text-4xl md:text-5xl lg:text-7xl font-bold leading-tight">
              I'm <span className="text-[#00cbd8]">Muhammad Pramudito</span>,
            </h1>
            <h2 className="text-2xl md:text-3xl lg:text-5xl font-bold text-gray-700">
              an Aspiring Software & UAV Engineer.
            </h2>
          </div>

          {/* Description */}
          <div className="space-y-4 max-w-3xl mx-auto">
            <p className="text-base md:text-lg lg:text-xl text-gray-600 leading-relaxed">
              I'm an Informatics graduate passionate about building innovative solutions in
              <span className="font-semibold text-[#0d0d0d]"> backend development</span>,
              <span className="font-semibold text-[#0d0d0d]"> UAV technology</span>, and
              <span className="font-semibold text-[#0d0d0d]"> drone control systems</span>.
            </p>

            <p className="text-base md:text-lg lg:text-xl text-gray-600 leading-relaxed">
              Scroll below to see how I’m creating things that move, in code and in the air.           </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-4 justify-center pt-6">

            <Link
              href="/projects"
              className="flex items-center justify-center gap-2 px-8 py-4 bg-white text-[#0d0d0d] font-medium rounded-lg border-2 border-[#0d0d0d] hover:bg-[#0d0d0d] hover:text-white hover:scale-105 transition-all duration-300 shadow-lg"
            >
              PROJECTS
            </Link>

            {/* <Link 
              href="/resume"
              className="flex items-center justify-center gap-2 px-8 py-4 bg-white text-[#0d0d0d] font-medium rounded-lg border-2 border-[#0d0d0d] hover:bg-[#0d0d0d] hover:text-white hover:scale-105 transition-all duration-300 shadow-lg"
            >
              RESUME
            </Link> */}
          </div>

          {/* Social Links */}
          <div className="flex gap-4 justify-center pt-4">
            <Link
              href="https://github.com/Pramudito2004"
              target="_blank"
              className="p-3 rounded-full bg-gray-100 hover:bg-[#00cbd8] hover:text-white transition-all duration-300"
            >
              <FaGithub className="text-2xl" />
            </Link>
            <Link
              href="https://linkedin.com/in/muhammad-pramudito-priambodo"
              target="_blank"
              className="p-3 rounded-full bg-gray-100 hover:bg-[#00cbd8] hover:text-white transition-all duration-300"
            >
              <FaLinkedin className="text-2xl" />
            </Link>
            <Link
              href="https://www.instagram.com/prama.dito/"
              target="_blank"
              className="p-3 rounded-full bg-gray-100 hover:bg-[#00cbd8] hover:text-white transition-all duration-300"
            >
              <FaInstagram className="text-2xl" />
            </Link>
            <a
              href="/cv/CV_Muhammad_Pramudito_Priambodo.pdf"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Lihat CV"
              title="CV Muhammad Pramudito Priambodo"
              className="flex items-center gap-2 px-4 py-3 rounded-full bg-gray-100 hover:bg-[#00cbd8] hover:text-white transition-all duration-300"
            >
              <FaFileAlt className="text-2xl" />
              <span className="font-semibold text-sm">CV</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}