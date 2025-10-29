"use client";

import { motion } from "framer-motion";
import { useInView } from "framer-motion";
import { useRef } from "react";
import Link from "next/link";
import { getFeaturedProjects } from "@/data/projects";

// Get featured projects from centralized data
const featuredProjects = getFeaturedProjects();

function ProjectCard({ project, index }) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });

  // Generate number display (01, 02, 03)
  const numberDisplay = String(index + 1).padStart(2, '0');

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 50 }}
      animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 50 }}
      transition={{
        duration: 0.6,
        delay: index * 0.2,
        ease: [0.22, 1, 0.36, 1],
      }}
      className="group relative"
    >
      {/* Project Card */}
      <div className="border-t border-gray-200 py-12 md:py-16 transition-all duration-300 px-4 md:px-8">
        <div className="max-w-4xl mx-auto">
          {/* Number & Title */}
          <div className="flex flex-col md:flex-row md:items-start gap-6 md:gap-12">
            {/* Number */}
            <div className="flex-shrink-0">
              <span className="text-5xl md:text-6xl font-bold text-[#00cbd8]/20 group-hover:text-[#00cbd8]/30 transition-colors duration-300">
                {numberDisplay}
              </span>
            </div>

            {/* Content */}
            <div className="flex-1 space-y-4">
              {/* Title */}
              <div>
                <h3 className="text-2xl md:text-3xl lg:text-4xl font-bold text-[#0d0d0d] mb-2 group-hover:text-gray-700 transition-colors duration-200">
                  {project.title}
                </h3>
                <p className="text-lg md:text-xl text-gray-500 font-medium">
                  {project.subtitle}
                </p>
              </div>

              {/* Description */}
              <p className="text-base md:text-lg text-gray-600 leading-relaxed max-w-3xl">
                {project.description}
              </p>

              {/* Tech Stack */}
              <div className="flex flex-wrap gap-2 pt-2">
                {project.tech.map((tech, idx) => (
                  <span
                    key={idx}
                    className="px-4 py-2 bg-white border border-gray-200 text-sm font-medium text-gray-700 rounded-lg hover:border-gray-300 transition-all duration-200"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export default function WhatIBuild() {
  const titleRef = useRef(null);
  const isTitleInView = useInView(titleRef, { once: true, margin: "-100px" });

  return (
    <section className="relative py-20 md:py-32 px-6 md:px-12 lg:px-16 bg-white">
      {/* Section Title */}
      <motion.div
        ref={titleRef}
        initial={{ opacity: 0, y: 30 }}
        animate={isTitleInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="max-w-6xl mx-auto mb-16 md:mb-24"
      >
        <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold text-[#0d0d0d] mb-4">
        Featured Projects
        </h2>
        <p className="text-lg md:text-xl text-gray-600 max-w-3xl">
        Showcasing what I've built and explored across software and UAV systems.
        </p>
      </motion.div>

      {/* Projects List */}
      <div className="max-w-6xl mx-auto">
        <div className="space-y-0">
          {featuredProjects.map((project, index) => (
            <ProjectCard key={project.id} project={project} index={index} />
          ))}
        </div>
      </div>

      {/* Bottom Border */}
      <div className="max-w-6xl mx-auto">
        <div className="border-t border-gray-200 mt-0"></div>
      </div>

      {/* View More Button */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={isTitleInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
        transition={{ duration: 0.6, delay: 0.8, ease: [0.22, 1, 0.36, 1] }}
        className="max-w-6xl mx-auto mt-12 md:mt-16 text-center"
      >
        <Link
          href="/projects"
          className="inline-flex items-center gap-3 px-8 py-4 bg-[#0d0d0d] text-white font-medium rounded-lg hover:bg-[#00cbd8] hover:scale-105 transition-all duration-300 shadow-lg group"
        >
          <span>View More Projects</span>
          <svg
            className="w-5 h-5 group-hover:translate-x-1 transition-transform duration-300"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M17 8l4 4m0 0l-4 4m4-4H3"
            />
          </svg>
        </Link>
      </motion.div>
    </section>
  );
}

