"use client";
import React from "react";
import WaitlistForm from "@/components/PageLayout/Home/WaitlistForm";
import WaitlistModalButton from "@/components/PageLayout/Home/WaitlistModal";
import Image from "next/image";
import Link from "next/link";
import { images } from "@/public/images/images";
import { Instagram } from "lucide-react";
import { SmileMark } from "@/components/globals/BrandMarks";

const Footer = ({
  waitlistCta = "form",
  variant = "site",
}: {
  waitlistCta?: "form" | "modal";
  /**
   * "waitlist" = pre-launch landing. The main-site routes (/meals,
   * /how-it-works, /about-us, /careers) are gated there: middleware
   * rewrites them back to the top of the landing, so those footer links
   * appeared broken. Point them at the matching sections already on
   * the waitlist page instead. Contact + legal pages are public during
   * pre-launch, so they keep their real routes.
   */
  variant?: "site" | "waitlist";
}) => {
  const { FoodMenu, LogoName } = images();
  const waitlist = variant === "waitlist";

  const menuLinks = waitlist
    ? [
        { label: "Browse Meals", href: "#join" },
        { label: "How It Works", href: "#how-it-works" },
      ]
    : [
        { label: "Browse Meals", href: "/meals" },
        { label: "How It Works", href: "/how-it-works" },
      ];

  const companyLinks = waitlist
    ? [
        { label: "About Us", href: "#what-is-foodgenie" },
        { label: "Our Story", href: "#our-story" },
        { label: "Contact Us", href: "/contact" },
        { label: "FAQs", href: "#faqs" },
      ]
    : [
        { label: "About Us", href: "/about-us" },
        { label: "Our Story", href: "/about-us#our-story" },
        { label: "Careers", href: "/careers" },
        { label: "Contact Us", href: "/contact" },
        { label: "FAQs", href: "/faqs" },
      ];

  const legalLinks = [
    { label: "Privacy Policy", href: "/privacy" },
    { label: "Terms & Conditions", href: "/terms" },
    { label: "Cookie Policy", href: "/cookies" },
    { label: "Refund Policy", href: "/refund" },
  ];

  // Only accounts that actually exist. The old Facebook/TikTok/X icons
  // linked to "#" (dead clicks); add them back with real URLs.
  const socialLinks = [
    {
      icon: <Instagram className="w-5 h-5" />,
      href: "https://www.instagram.com/thefoodgenie.ca",
      label: "Instagram",
    },
  ];

  return (
    <div className="mt-60">
      <footer className="w-full bg-[#1A1A1A] text-white -mt-16 md:-mt-20 pt-20 md:pt-24 pb-8 relative z-10">
        <div className="w-full pb-16 md:pb-20 absolute -top-24 z-20">
          <div className="container mx-auto px-5 md:px-[97px]">
            <div className="relative w-full max-w-5xl mx-auto">
              <div className="relative rounded-2xl md:rounded-3xl overflow-hidden shadow-2xl">
                <div className="absolute inset-0 z-0">
                  <Image
                    src={FoodMenu}
                    alt="Nigerian Food"
                    fill
                    className="object-cover"
                  />
                  <div
                    className="absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(259.8deg, rgba(151, 151, 151, 0.450826) -69.73%, rgba(74, 74, 74, 0.730693) 52.13%, #000000 118.77%)",
                    }}
                  />
                </div>

                <div className="relative z-10 px-5 sm:px-8 md:px-16 py-8 md:py-16 text-center">
                  <h2 className="font-recoleta text-white text-lg sm:text-2xl md:text-4xl font-normal mb-2 md:mb-4">
                    Launching this spring in Toronto
                  </h2>
                  <p className="font-campton text-white/90 text-xs sm:text-sm md:text-base mb-5 md:mb-8 max-w-2xl mx-auto">
                    Be the first to experience authentic Nigerian cuisine
                    delivered fresh to your door. Join the waitlist and
                    we&apos;ll email you the moment we open.
                  </p>

                  {waitlistCta === "modal" ? (
                    <WaitlistModalButton placement="footer" />
                  ) : (
                    <div className="max-w-xl mx-auto [&_form]:mx-auto [&_button[type=submit]]:w-full sm:[&_button[type=submit]]:w-auto">
                      <WaitlistForm placement="footer" tone="dark" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className=" mx-auto px-5 md:px-[97px] md:mt-[25rem] mt-[24rem]">
          <div className="hidden md:flex md:justify-between gap-8 lg:gap-12 mb-12">
            <div className="md:max-w-[350px] lg:max-w-[396px]">
              <Image
                src={LogoName}
                alt="FoodGenie"
                width={150}
                height={50}
                className="mb-3"
              />
              <SmileMark className="mb-6 h-7 w-20 text-[#FF7C36]" />
              <p className="font-campton text-white/70 text-sm leading-relaxed mb-6">
                Get set for your new routine with chef-prepared Nigerian meals,
                ready when you are.
              </p>

              <div className="flex gap-3">
                {socialLinks.map((social, index) => (
                  <Link
                    key={index}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.label}
                    className="w-10 h-10 rounded-full bg-white/10 hover:bg-[#FF7C36] flex items-center justify-center transition-colors"
                  >
                    {social.icon}
                  </Link>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-8 lg:gap-12">
              <div>
                <h3 className="font-campton text-white font-semibold text-base lg:text-lg mb-3 lg:mb-4">
                  Menu
                </h3>
                <ul className="space-y-2 lg:space-y-3">
                  {menuLinks.map((link, index) => (
                    <li key={index}>
                      <Link
                        href={link.href}
                        className="font-campton text-white/70 hover:text-white active:text-[#FF7C36] transition-colors text-sm"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="font-campton text-white font-semibold text-base lg:text-lg mb-3 lg:mb-4">
                  Company
                </h3>
                <ul className="space-y-2 lg:space-y-3">
                  {companyLinks.map((link, index) => (
                    <li key={index}>
                      <Link
                        href={link.href}
                        className="font-campton text-white/70 hover:text-white active:text-[#FF7C36] transition-colors text-sm"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Legal */}
              <div>
                <h3 className="font-campton text-white font-semibold text-base lg:text-lg mb-3 lg:mb-4">
                  Legal
                </h3>
                <ul className="space-y-2 lg:space-y-3">
                  {legalLinks.map((link, index) => (
                    <li key={index}>
                      <Link
                        href={link.href}
                        className="font-campton text-white/70 hover:text-white active:text-[#FF7C36] transition-colors text-sm"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Mobile Layout */}
          <div className="md:hidden mb-8">
            {/* Logo & Description */}
            <div className="mb-8">
              <Image
                src={LogoName}
                alt="FoodGenie"
                width={120}
                height={40}
                className="mb-2"
              />
              <SmileMark className="mb-4 h-6 w-16 text-[#FF7C36]" />
              <p className="font-campton text-white/70 text-sm leading-relaxed">
                Get set for your new routine with chef-prepared Nigerian meals,
                ready when you are.
              </p>
            </div>

            {/* Menu Section */}
            <div className="mb-6">
              <h3 className="font-campton text-white font-semibold text-base mb-3">
                Menu
              </h3>
              <ul className="space-y-2">
                {menuLinks.map((link, index) => (
                  <li key={index}>
                    <Link
                      href={link.href}
                      className="font-campton text-white/70 text-sm"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Company Section */}
            <div className="mb-6">
              <h3 className="font-campton text-white font-semibold text-base mb-3">
                Company
              </h3>
              <ul className="space-y-2">
                {companyLinks.map((link, index) => (
                  <li key={index}>
                    <Link
                      href={link.href}
                      className="font-campton text-white/70 text-sm"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Legal Section */}
            <div className="mb-8">
              <h3 className="font-campton text-white font-semibold text-base mb-3">
                Legal
              </h3>
              <ul className="space-y-2">
                {legalLinks.map((link, index) => (
                  <li key={index}>
                    <Link
                      href={link.href}
                      className="font-campton text-white/70 text-sm"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Social Icons Mobile */}
            <div className="flex justify-center gap-4 mb-8">
              {socialLinks.map((social, index) => (
                <Link
                  key={index}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.label}
                  className="w-10 h-10 rounded-full bg-white/10 hover:bg-[#FF7C36] flex items-center justify-center transition-colors"
                >
                  {social.icon}
                </Link>
              ))}
            </div>
          </div>

          {/* Bottom Bar */}
          <div className="border-t border-white/10 pt-6">
            <p className="font-campton text-white/50 text-xs md:text-sm text-center">
              © {new Date().getFullYear()} FoodGenie. Fresh Nigerian Meals in Toronto |{" "}
              <a
                href="mailto:order@foodgeniemeals.ca"
                className="hover:text-white transition-colors"
              >
                order@foodgeniemeals.ca
              </a>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Footer;
