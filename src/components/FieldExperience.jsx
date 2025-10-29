"use client";

import { motion } from "framer-motion";
import { useInView } from "framer-motion";
import { useRef } from "react";
import Image from "next/image";
import { Swiper, SwiperSlide } from "swiper/react";
import { Navigation, Pagination } from "swiper/modules";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";
import { getAllActivities } from "@/data/activities";

// Get all activities from centralized data
const activities = getAllActivities();

function ActivityCard({ activity }) {
  // Special positioning for Mobile GCS Development image
  const imagePosition = activity.id === 3 ? "object-bottom" : "object-center";
  
  return (
    <div className="h-full">
      <div className="h-full">
        {/* Image Container */}
        <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-gray-100 shadow-sm">
          <Image
            src={activity.image}
            alt={activity.title}
            fill
            className={`object-cover ${imagePosition}`}
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          />
        </div>

        {/* Content */}
        <div className="mt-4">
          <h3 className="text-lg md:text-xl font-bold text-[#0d0d0d] mb-1 text-start pl-1">
            {activity.title}
          </h3>
          <p className="text-sm text-gray-500 font-medium text-start pl-1">{activity.year}</p>
        </div>
      </div>
    </div>
  );
}

export default function FieldExperience() {
  const titleRef = useRef(null);
  const isTitleInView = useInView(titleRef, { once: true, margin: "-100px" });

  return (
    <section className="relative py-20 md:py-32 px-6 md:px-12 lg:px-16 bg-gray-50">
      <div className="max-w-7xl mx-auto">
        {/* Section Title */}
        <motion.div
          ref={titleRef}
          initial={{ opacity: 0, y: 30 }}
          animate={isTitleInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="mb-16 md:mb-24"
        >
          <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold text-[#0d0d0d] mb-4">
            Activities & Experience
          </h2>
          <p className="text-lg md:text-xl text-gray-600 max-w-3xl">
          A few things I’ve worked on in UAVs and software development.          </p>
        </motion.div>

        {/* Activities Carousel */}
        <div className="relative px-12">
          <Swiper
            modules={[Navigation, Pagination]}
            spaceBetween={30}
            slidesPerView={1}
            loop={true}
            navigation={{
              prevEl: ".swiper-button-prev-custom",
              nextEl: ".swiper-button-next-custom",
            }}
            pagination={{
              clickable: true,
              dynamicBullets: true,
            }}
            breakpoints={{
              640: {
                slidesPerView: 1,
                spaceBetween: 20,
              },
              768: {
                slidesPerView: 2,
                spaceBetween: 25,
              },
              1024: {
                slidesPerView: 3,
                spaceBetween: 30,
              },
            }}
            className="field-experience-swiper"
          >
            {activities.map((activity) => (
              <SwiperSlide key={activity.id}>
                <ActivityCard activity={activity} />
              </SwiperSlide>
            ))}
          </Swiper>

          {/* Custom Navigation Arrows */}
          <button
            className="swiper-button-prev-custom absolute left-0 top-1/2 -translate-y-1/2 z-10 w-12 h-12 bg-white border-2 border-gray-300 rounded-full flex items-center justify-center shadow-md"
            aria-label="Previous slide"
          >
            <svg
              className="w-6 h-6 text-[#0d0d0d]"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </button>

          <button
            className="swiper-button-next-custom absolute right-0 top-1/2 -translate-y-1/2 z-10 w-12 h-12 bg-white border-2 border-gray-300 rounded-full flex items-center justify-center shadow-md"
            aria-label="Next slide"
          >
            <svg
              className="w-6 h-6 text-[#0d0d0d]"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 5l7 7-7 7"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Custom Swiper Styles */}
      <style jsx global>{`
        .field-experience-swiper {
          padding-bottom: 50px !important;
        }

        .field-experience-swiper .swiper-pagination {
          bottom: 0 !important;
        }

        .field-experience-swiper .swiper-pagination-bullet {
          width: 10px;
          height: 10px;
          background: #d1d5db;
          opacity: 1;
          transition: all 0.3s ease;
        }

        .field-experience-swiper .swiper-slide {
          height: auto;
          display: flex;
        }

        .field-experience-swiper .swiper-slide > div {
          width: 100%;
        }
      `}</style>
    </section>
  );
}

