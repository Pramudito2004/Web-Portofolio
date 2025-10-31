// ============================================
// PROJECTS DATA - Centralized Management
// ============================================
// All projects data stored here for easy maintenance
// Import where needed: components, pages, etc.

export const allProjects = [
  // ==========================================
  // FEATURED PROJECTS (Main 3)
  // ==========================================
  {
    id: 1,
    featured: true,
    title: "AI-Enabled Ground Control Station",
    subtitle: "Web-based GCS with AI Assistant and Voice Command",
    description:
      "Web-based GCS built with integrated AI assistant and voice command, enabling intuitive UAV control and telemetry visualization. Features real-time data monitoring, mission planning, and autonomous flight capabilities.",
    tech: ["HTML", "CSS", "JavaScript", "Python", "PX4", "MAVLink", "Open AI"],
  },
  {
    id: 2,
    featured: true,
    title: "Quadplane Tiltrotor Control Configuration",
    subtitle: "Software Configuration for Quadplane Systems",
    description:
      "Developed software-side configurations for quadplane tiltrotor systems, focusing on parameter tuning, mission planning, and flight logic setup using Mission Planner and PX4 stack. Includes VTOL transition logic and flight mode optimization.",
    tech: ["Mission Planner", "PX4", "MAVLink", "Python"],

  },
  {
    id: 3,
    featured: true,
    title: "Akasha Planner",
    subtitle: "Android-based GCS Application",
    description:
    "An Android-based Ground Control Station developed as part of the Bengawan UV Team Aero. Features include controlling and monitoring the Flight Controller (FC) via MAVLink for real-time telemetry, mode setting (AUTO, ARM/DISARM), and mission management. This project received an official copyright (HAKI EC002024185112) for its innovative design.",
    tech: ["Kotlin", "Python", "MAVSDK", "Raspberry Pi", "ROS"],

  },
  {
    id: 4,
    featured: false,
    title: "BookIt",
    subtitle: "Event Ticketing Web Platform",
    description:
      "A modern web platform for managing online ticket sales for events such as concerts and exhibitions. Built with Next.js and PostgreSQL, featuring categorized seat selection, Midtrans payment integration, and digital ticket management for both users and organizers.",
    tech: ["Next.js", "PostgreSQL", "Prisma ORM", "Midtrans", "Vercel"],
    // link: "https://bookit5.vercel.app/",
  },
  {
    id: 5,
    featured: true,
    title: "ChitChat",
    subtitle: "Android Instant Messaging Application",
    description:
      "A real-time messaging application developed in Kotlin with Firebase backend. Includes secure login and registration, OTP authentication, and support for text and image messages. Designed for fast, reliable, and secure communication.",
    tech: ["Kotlin", "Firebase", "Android"],
  },
  {
    id: 4,
    featured: false,
    title: "HealLink",
    subtitle: "Mental Health Tracking Mobile App",
    description:
      "A mobile journaling app that helps users assess and improve their mental health. It analyzes user entries to provide general assessments, recommendations, and tools like nearby hospital locators and relaxing music playlists.",
    tech: ["Kotlin", "Retrofit", "Room DB", "Figma"],
  },
  {
    id: 5,
    featured: false,
    title: "Flappy Bird Remake",
    subtitle: "Unity Game Development Project",
    description:
      "A complete rebuild of the classic Flappy Bird game using Unity and C#. Demonstrates understanding of game mechanics including physics, collision detection, and scoring system.",
    tech: ["Unity", "C#"],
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
