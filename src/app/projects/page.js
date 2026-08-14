"use client";

import { motion } from "framer-motion";
import { useInView } from "framer-motion";
import { useRef } from "react";
import { getAllProjects, getProjectStats } from "@/data/projects";

// Get all projects and stats from centralized data
const allProjects = getAllProjects();
const stats = getProjectStats();

function ProjectCard({ project, index }) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 30 }}
      animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
      transition={{
        duration: 0.5,
        delay: index * 0.1,
        ease: [0.22, 1, 0.36, 1],
      }}
      className="group"
    >
      <div className="border border-gray-200 rounded-2xl p-6 md:p-8 hover:shadow-xl transition-all duration-500 bg-white">
        {/* Category & Status */}
        <div className="flex items-center justify-between mb-4">
          {/* <span className="text-sm font-semibold text-[#00cbd8] uppercase tracking-wider">
            {project.category}
          </span> */}
          {/* <span
            className={`text-xs px-3 py-1 rounded-full font-medium ${
              project.status === "Completed"
                ? "bg-green-100 text-green-700"
                : "bg-yellow-100 text-yellow-700"
            }`}
          >
            {project.status}
          </span> */}
        </div>

        {/* Title */}
        <h3 className="text-2xl md:text-3xl font-bold text-[#0d0d0d] mb-2 transition-colors duration-300">
          {project.title}
        </h3>
        <p className="text-lg text-gray-500 font-medium mb-4">
          {project.subtitle}
        </p>

        {/* Description */}
        <p className="text-base text-gray-600 leading-relaxed mb-6">
          {project.description}
        </p>

        {/* Tech Stack */}
        <div className="flex flex-wrap gap-2">
          {project.tech.map((tech, idx) => (
            <span
              key={idx}
              className="px-3 py-1 bg-gray-50 border border-gray-200 text-sm text-gray-700 rounded-lg hover:border-gray-300 hover:text-gray-700 hover:bg-white transition-all duration-300"
            >
              {tech}
            </span>
          ))}
        </div>

        {/* Links */}
        {(project.github || project.live) && (
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {project.github && (
              <a
                href={project.github}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-[#00cbd8] transition-colors duration-300"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 .5C5.73.5.5 5.73.5 12a11.5 11.5 0 0 0 7.86 10.92c.575.106.785-.25.785-.556 0-.274-.01-1.0-.015-1.96-3.196.695-3.87-1.54-3.87-1.54-.523-1.33-1.277-1.684-1.277-1.684-1.044-.714.08-.7.08-.7 1.155.082 1.763 1.187 1.763 1.187 1.026 1.758 2.693 1.25 3.35.955.104-.744.402-1.25.73-1.538-2.553-.29-5.238-1.277-5.238-5.683 0-1.255.448-2.28 1.183-3.084-.119-.29-.513-1.46.112-3.043 0 0 .965-.31 3.163 1.178a10.98 10.98 0 0 1 5.76 0c2.196-1.488 3.16-1.178 3.16-1.178.627 1.583.233 2.753.114 3.043.737.804 1.182 1.829 1.182 3.084 0 4.417-2.69 5.39-5.25 5.674.413.356.78 1.057.78 2.13 0 1.538-.014 2.778-.014 3.157 0 .309.207.668.79.555A11.5 11.5 0 0 0 23.5 12C23.5 5.73 18.27.5 12 .5Z" />
                </svg>
                <span>GitHub</span>
              </a>
            )}
            {project.live && (
              <a
                href={project.live}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm font-medium text-gray-700 hover:text-[#00cbd8] transition-colors duration-300"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                  <polyline points="15 3 21 3 21 9" />
                  <line x1="10" y1="14" x2="21" y2="3" />
                </svg>
                <span>Live Demo</span>
              </a>
            )}
          </div>
        )}

        {/* Year */}
        {/* <div className="mt-6 pt-6 border-t border-gray-100">
          <span className="text-sm text-gray-400 font-medium">
            Year: {project.year}
          </span>
        </div> */}
      </div>
    </motion.div>
  );
}

export default function ProjectsPage() {
  const titleRef = useRef(null);
  const isTitleInView = useInView(titleRef, { once: true });

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="min-h-screen bg-white py-20 px-6 md:px-12 lg:px-16"
    >
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <motion.div
          ref={titleRef}
          initial={{ opacity: 0, y: 30 }}
          animate={isTitleInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="mb-16 md:mb-24"
        >
          <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold text-[#0d0d0d] mb-6">
            Featured Projects
          </h1>
          <p className="text-xl md:text-2xl text-gray-600 max-w-3xl">
            Some of the projects I’ve worked on in software, UAV systems, and
            Ground Control Station development.
          </p>
        </motion.div>

        {/* Projects Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
          {allProjects.map((project, index) => (
            <ProjectCard key={project.id} project={project} index={index} />
          ))}
        </div>
      </div>
    </motion.div>
  );
}
