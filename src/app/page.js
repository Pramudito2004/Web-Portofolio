"use client";

import { motion } from "framer-motion";
import HeroSection from "@/components/HeroSection";
import WhatIBuild from "@/components/WhatIBuild";
import FieldExperience from "@/components/FieldExperience";

export default function Home() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      <HeroSection />
      <WhatIBuild />
      <FieldExperience />
    </motion.div>
  );
}
