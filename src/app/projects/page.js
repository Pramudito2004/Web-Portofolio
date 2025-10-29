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
