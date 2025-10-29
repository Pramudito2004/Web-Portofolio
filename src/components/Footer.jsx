export default function Footer() {
  return (
    <footer className="bg-white border-t border-gray-200 py-8 px-6 md:px-12 lg:px-16">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="text-center md:text-left">
            <p className="text-sm text-gray-600">
              © {new Date().getFullYear()} <span className="font-semibold text-[#0d0d0d]">Muhammad Pramudito</span>
            </p>
          </div>
          
          <div className="flex gap-4">
            {/* <a 
              href="mailto:your.email@example.com" 
              className="text-sm text-gray-600 hover:text-[#00cbd8] transition-colors"
            >
              Email
            </a> */}
            {/* <span className="text-gray-300">|</span> */}
            <a 
              href="https://linkedin.com/in/muhammad-pramudito-priambodo" 
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-gray-600 hover:text-[#00cbd8] transition-colors"
            >
              LinkedIn
            </a>
            <span className="text-gray-300">|</span>
            <a 
              href="https://www.instagram.com/prama.dito/" 
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-gray-600 hover:text-[#00cbd8] transition-colors"
            >
              Instagram
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}