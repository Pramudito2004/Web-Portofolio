// ============================================
// ACTIVITIES & EXPERIENCE DATA - Centralized Management
// ============================================
// All activities and experiences stored here
// Import where needed: components, pages, etc.
// Total activities: 8

export const allActivities = [
  {
    id: 1,
    image: "/images/activities/tf quadplane tiltrotor.jpg",
    title: "Flight Test – Quadplane Tiltrotor",
    year: "2024 – Field Testing & Demonstration",
  },
  {
    id: 3,
    image: "/images/activities/Mobile Ground Control Station Development.jpg",
    title: "Mobile Ground Control Station",
    year: "2023 – Software Development Project",
  },
  {
    id: 4,
    image: "/images/activities/testing at and voice command.jpg",
    title: "System Integration & Testing",
    year: "2024 – AI & Voice Command GCS",
  },
  {
    id: 5,
    image: "/images/activities/krti 2025 demos.jpg",
    title: "KRTI 2025 Competition",
    year: "2025 – National Robotics Contest",
  },
  {
    id: 6,
    image: "/images/activities/krti 2024 demonstration.jpg",
    title: "KRTI 2024 Competition",
    year: "2024 – National Robotics Contest",
  },
  {
    id: 7,
    image: "/images/activities/Indonesia Aerospace hackathon 2025.jpg",
    title: "Finalist – Indonesia Aerospace Hackathon",
    year: "2025 – Innovation Challenge",
  },
  {
    id: 8,
    image: "/images/activities/Exhibition – Team TD Booth.jpg",
    title: "Team TD Exhibition Booth",
    year: "2024 – Technology Showcase",
  },
  {
    id: 9,
    image: "/images/activities/mengisi materi magang bengawan uv.jpg",
    title: "Internship Training Workshop",
    year: "2024 – Bengawan UV Program",
  },
];

export const getAllActivities = () => {
  return allActivities;
};

// Get activities by year
export const getActivitiesByYear = (year) => {
  return allActivities.filter((activity) => activity.year.includes(year));
};

// Get activity by ID
export const getActivityById = (id) => {
  return allActivities.find((activity) => activity.id === id);
};

// Get activity statistics
export const getActivityStats = () => {
  return {
    total: allActivities.length,
  };
};
