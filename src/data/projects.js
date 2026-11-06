// ============================================
// PROJECTS DATA - Centralized Management
// ============================================
// All projects data stored here for easy maintenance
// Import where needed: components, pages, etc.
//
// Fields:
//   id         unique number (used for React keys & lookups)
//   featured   true -> shown on landing page (WhatIBuild)
//   domain     short accent label (e.g. "Aerospace / GCS")
//   title, subtitle, description
//   tech       string[] of technologies
//   github     (optional) repository URL
//   live       (optional) live demo URL

export const allProjects = [
  // ==========================================
  // FEATURED PROJECTS
  // ==========================================
  {
    id: 14,
    featured: true,
    domain: "Web / Backend",
    title: "Human Resource Information System (HRIS)",
    subtitle: "Internship Project at PT Indarchi Architect Team",
    description:
      "Built as one of the backend developers in a 10-person intern team. The system is now used by more than 100 employees for personnel records, attendance, project management, and reporting. I worked on the database structure, REST API endpoints, business rules, data validation, and role-based access, and tested features before release.",
    tech: ["Laravel", "Inertia.js", "MySQL", "REST API", "Git"],
  },
  {
    id: 1,
    featured: true,
    domain: "Aerospace / GCS",
    title: "AI-Enabled Ground Control Station",
    subtitle: "Web-based GCS with AI Assistant and Voice Command",
    description:
      "Web-based GCS built with integrated AI assistant and voice command, enabling intuitive UAV control and telemetry visualization. Features real-time data monitoring, mission planning, and autonomous flight capabilities.",
    tech: ["HTML", "CSS", "JavaScript", "Python", "PX4", "MAVLink", "Open AI"],
    github: "https://github.com/Pramudito2004/MAVProxyBengawanUV",
  },
  {
    id: 2,
    featured: true,
    domain: "Aerospace / UAV",
    title: "Quadplane Tiltrotor Control Configuration",
    subtitle: "Software Configuration for Quadplane Systems",
    description:
      "Developed software-side configurations for quadplane tiltrotor systems, focusing on parameter tuning, mission planning, and flight logic setup using Mission Planner and PX4 stack. Includes VTOL transition logic and flight mode optimization.",
    tech: ["Mission Planner", "PX4", "MAVLink", "Python"],
  },
  {
    id: 3,
    featured: true,
    domain: "Aerospace / Android GCS",
    title: "Akasha Planner",
    subtitle: "Android-based GCS Application",
    description:
      "An Android-based Ground Control Station developed as part of the Bengawan UV Team Aero. Features include controlling and monitoring the Flight Controller (FC) via MAVLink for real-time telemetry, mode setting (AUTO, ARM/DISARM), and mission management. This project received an official copyright (HAKI EC002024185112) for its innovative design.",
    tech: ["Kotlin", "Python", "MAVSDK", "Raspberry Pi", "ROS"],
  },
  {
    id: 4,
    featured: false,
    domain: "Web / Fullstack",
    title: "BookIt",
    subtitle: "Event Ticketing Web Platform",
    description:
      "A modern web platform for managing online ticket sales for events such as concerts and exhibitions. Built with Next.js and PostgreSQL, featuring categorized seat selection, Midtrans payment integration, and digital ticket management for both users and organizers.",
    tech: ["Next.js", "PostgreSQL", "Prisma ORM", "Midtrans", "Vercel"],
    github: "https://github.com/Pramudito2004/BookIt",
    live: "https://bookit5.vercel.app/",
  },
  {
    id: 5,
    featured: false,
    domain: "Mobile / Android",
    title: "ChitChat",
    subtitle: "Android Instant Messaging Application",
    description:
      "A real-time messaging application developed in Kotlin with Firebase backend. Includes secure login and registration, OTP authentication, and support for text and image messages. Designed for fast, reliable, and secure communication.",
    tech: ["Kotlin", "Firebase", "Android"],
    github: "https://github.com/Pramudito2004/ChatAppChitChat",
  },
  {
    id: 6,
    featured: false,
    domain: "Mobile / Health",
    title: "HealLink",
    subtitle: "Mental Health Tracking Mobile App",
    description:
      "A mobile journaling app that helps users assess and improve their mental health. It analyzes user entries to provide general assessments, recommendations, and tools like nearby hospital locators and relaxing music playlists.",
    tech: ["Kotlin", "Retrofit", "Room DB", "Figma"],
  },
  {
    id: 7,
    featured: false,
    domain: "Game Dev",
    title: "Flappy Bird Remake",
    subtitle: "Unity Game Development Project",
    description:
      "A complete rebuild of the classic Flappy Bird game using Unity and C#. Demonstrates understanding of game mechanics including physics, collision detection, and scoring system.",
    tech: ["Unity", "C#"],
    github: "https://github.com/Pramudito2004/FlappyBirdUnity",
  },

  // ==========================================
  // ADDED FROM GITHUB (2026)
  // ==========================================
  {
    id: 9,
    featured: false,
    domain: "AI / Research",
    title: "Steam Reviews Sentiment Forecasting",
    subtitle: "BERT Sentiment–Topic Forecasting Framework",
    description:
      "A research and replication package that forecasts user perception of Steam game reviews across 15 games in 5 genres. It combines BERT-based sentiment analysis with topic modeling and topic attribution to build weekly time-series forecasts of community sentiment.",
    tech: ["Python", "BERT", "NLP", "Topic Modeling", "Jupyter"],
    github: "https://github.com/Pramudito2004/steam-ups-forecasting",
  },
  {
    id: 10,
    featured: false,
    domain: "Blockchain / Web3",
    title: "SuiPulse — Dead Man's Switch",
    subtitle: "On-chain Digital Asset Inheritance (Sui)",
    description:
      "A decentralized 'Dead Man's Switch' protocol on the Sui blockchain. Assets are locked in a Smart Vault that monitors the owner's activity; if the owner stops sending a periodic 'Proof of Life' ping, the smart contract automatically transfers ownership to a registered heir.",
    tech: ["Sui", "Move", "TypeScript", "React", "Smart Contracts"],
    github: "https://github.com/Pramudito2004/SuiPulse",
  },
  {
    id: 11,
    featured: false,
    domain: "Computer Vision",
    title: "Real-Time Computer Vision Suite",
    subtitle: "Object & Color Detection with OpenCV",
    description:
      "A collection of real-time computer vision experiments in Python and OpenCV — manual YOLOv4 object detection via OpenCV's DNN module, fast common-object detection with cvlib, and color detection developed during an internship at Bengawan UV.",
    tech: ["Python", "OpenCV", "YOLOv4", "cvlib", "Computer Vision"],
    github: "https://github.com/Pramudito2004/Manual-Object-Detection",
  },
  {
    id: 12,
    featured: false,
    domain: "Web / Frontend",
    title: "PathSync",
    subtitle: "Next.js Web Application",
    description:
      "A modern web application built with Next.js and React, structured around a clean, component-based architecture and a responsive user interface.",
    tech: ["Next.js", "React", "TypeScript", "Tailwind CSS"],
    github: "https://github.com/Pramudito2004/PathSync",
  },
  {
    id: 13,
    featured: false,
    domain: "Semantic Web / AI",
    title: "Teman Klinik — Semantic Web",
    subtitle: "Ontology-Driven Clinic Web App",
    description:
      "A semantic web application that models a clinic domain ('Teman Klinik') as an OWL/RDF ontology built in Protégé and served through a Flask backend. Demonstrates knowledge representation and querying of structured medical data via a Turtle (.ttl) knowledge graph.",
    tech: ["Python", "Flask", "OWL/RDF", "Protégé", "Semantic Web"],
    github: "https://github.com/Pramudito2004/Semantic-Web-Project",
  },
];

// ==========================================
// HELPER FUNCTIONS
// ==========================================

// Get only featured projects (for landing page)
export const getFeaturedProjects = () => {
  return allProjects.filter((project) => project.featured === true);
};

// Get all projects (for projects page)
export const getAllProjects = () => {
  return allProjects;
};

// Get projects by category
export const getProjectsByCategory = (category) => {
  return allProjects.filter((project) => project.category === category);
};

// Get projects by status
export const getProjectsByStatus = (status) => {
  return allProjects.filter((project) => project.status === status);
};

// Get project by ID
export const getProjectById = (id) => {
  return allProjects.find((project) => project.id === id);
};

// Get all unique categories
export const getAllCategories = () => {
  const categories = allProjects.map((project) => project.category);
  return [...new Set(categories)];
};

// Get project statistics
export const getProjectStats = () => {
  return {
    total: allProjects.length,
    completed: allProjects.filter((p) => p.status === "Completed").length,
    inProgress: allProjects.filter((p) => p.status === "In Progress").length,
    featured: allProjects.filter((p) => p.featured === true).length,
  };
};
