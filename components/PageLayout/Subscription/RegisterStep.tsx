"use client";
import React, { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { useSubscriptionStore } from "@/store/subscriptionStore";
import { toast } from "sonner";
import Link from "next/link";
import { PhoneInput, isValidCanadianPhone, toCanadianE164 } from "@/components/ui/phone-input";
import { login, register, getCurrentUser, getStoredUser, logout, type AuthUser } from "@/lib/api/auth";
import { getAccessToken } from "@/lib/api/http";

const RegisterStep = () => {
  const previousStep = useSubscriptionStore((state) => state.previousStep);
  const nextStep = useSubscriptionStore((state) => state.nextStep);
  const setRegistrationData = useSubscriptionStore(
    (state) => state.setRegistrationData
  );
  const email = useSubscriptionStore((state) => state.email);
  const phoneNumber = useSubscriptionStore((state) => state.phoneNumber);

  const [formData, setFormData] = useState({
    email: email || "",
    phoneNumber: phoneNumber || "",
    password: "",
    confirmPassword: "",
    agreedToTerms: false,
  });

  const [mode, setMode] = useState<"signup" | "login">("signup");
  // Already signed in (customer or admin): checkout must not ask again.
  // Token persists in localStorage; verify it against the API on mount.
  const [signedInUser, setSignedInUser] = useState<AuthUser | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const user = getAccessToken() ? await getCurrentUser() : null;
      if (!cancelled) { setSignedInUser(user); setCheckingAuth(false); }
    })();
    return () => { cancelled = true; };
  }, []);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Password validation
  const validatePassword = (password: string) => {
    const requirements = {
      length: password.length >= 8,
      uppercase: /[A-Z]/.test(password),
      lowercase: /[a-z]/.test(password),
      number: /[0-9]/.test(password),
    };
    return requirements;
  };

  const passwordRequirements = validatePassword(formData.password);

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    // Email validation
    if (!formData.email) {
      newErrors.email = "Please enter a valid email address";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = "Please enter a valid email address";
    }

    // Phone validation (Canada +1, issue #10)
    if (mode === "signup" && !isValidCanadianPhone(formData.phoneNumber)) {
      newErrors.phoneNumber = "Please enter a valid Canadian phone number";
    }

    // Password validation (strength rules only for new accounts)
    if (!formData.password) {
      newErrors.password = "Password is required";
    } else if (mode === "signup" && !Object.values(passwordRequirements).every(Boolean)) {
      newErrors.password = "Password does not meet all requirements";
    }
    if (mode === "signup" && formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match";
    }
    if (mode === "signup" && !formData.agreedToTerms) {
      newErrors.terms = "You must agree to the terms";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleContinue = async () => {
    if (!validateForm()) { toast.error("Please fix the errors in the form"); return; }
    setSubmitting(true);
    try {
      // Meal selections live in the subscription store and are untouched by
      // authentication, so they survive login/signup (issue #9).
      if (mode === "login") {
        await login({ email: formData.email, password: formData.password });
        toast.success("Welcome back!");
      } else if (!getAccessToken()) {
        await register({
          name: formData.email.split("@")[0],
          email: formData.email,
          password: formData.password,
          phone: toCanadianE164(formData.phoneNumber),
        });
        toast.success("Account created!");
      }
      setRegistrationData({
        email: formData.email,
        phoneNumber: formData.phoneNumber,
        password: "",
        agreedToTerms: formData.agreedToTerms,
      });
      nextStep();
    } catch {
      toast.error(mode === "login"
        ? "Login failed. Check your email and password."
        : "Could not create your account. That email may already be registered — try logging in.");
    } finally { setSubmitting(false); }
  };

  const handleGoogleSignIn = () => {
    // Google OAuth implementation
    toast.info("Google sign-in will be implemented");
  };

  if (checkingAuth) {
    return <div className="p-6 md:p-12 max-w-2xl mx-auto text-center font-campton text-[#868686]">Checking your sign-in…</div>;
  }
  if (signedInUser) {
    return (
      <div className="p-6 md:p-12 max-w-2xl mx-auto text-center">
        <p className="font-calligraffitti text-[#FF7C36] text-lg mb-2">Almost there!</p>
        <h1 className="font-recoleta text-[#222021] text-3xl md:text-4xl mb-3">You&apos;re signed in</h1>
        <p className="font-campton text-[#868686] text-sm mb-8">
          Continuing as {signedInUser.email}
          {signedInUser.role === "admin" ? " (admin account — you can check out normally)" : ""}
        </p>
        <Button className="w-full font-campton py-6 bg-[#FF7C36] hover:bg-[#E56A28] text-white"
          onClick={() => { setRegistrationData({ email: signedInUser.email, phoneNumber: phoneNumber || "", password: "", agreedToTerms: true }); nextStep(); }}>
          Continue to delivery details
        </Button>
        <button type="button" className="mt-4 font-campton text-sm text-[#868686] underline"
          onClick={() => { logout(); setSignedInUser(null); }}>
          Not you? Sign in with a different account
        </button>
        <div><button onClick={previousStep} className="mt-6 inline-flex items-center gap-2 text-[#868686] hover:text-[#FF7C36] font-campton text-sm"><ArrowLeft className="w-5 h-5" /> Back to meals</button></div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-12 max-w-2xl mx-auto">
      {/* Back Button */}
      <button
        onClick={previousStep}
        className="flex items-center gap-2 text-[#868686] hover:text-[#FF7C36] transition-colors mb-6"
      >
        <ArrowLeft className="w-5 h-5" />
        <span className="font-campton text-sm">Back</span>
      </button>

      {/* Header */}
      <div className="text-center mb-8">
        <p className="font-calligraffitti text-[#FF7C36] text-lg mb-2">
          Almost there!
        </p>
        <h1 className="font-recoleta text-[#222021] text-3xl md:text-4xl mb-3">
          {mode === "login" ? "Welcome Back" : "Create Your Account"}
        </h1>
        <p className="font-campton text-[#868686] text-sm">
          {mode === "login" ? "Log in to continue with your selected meals" : "Save your details so checkout is fast every week"}
        </p>
      </div>

      {/* Sign up / Log in toggle (issue #9) */}
      <div className="grid grid-cols-2 gap-2 mb-6 bg-[#F5F5F5] rounded-lg p-1">
        {(["signup", "login"] as const).map((m) => (
          <button key={m} type="button" onClick={() => { setMode(m); setErrors({}); }}
            className={`font-campton text-sm py-2.5 rounded-md transition-colors ${mode === m ? "bg-white text-[#222021] font-semibold shadow-sm" : "text-[#868686]"}`}>
            {m === "signup" ? "Sign Up" : "Log In"}
          </button>
        ))}
      </div>

      {/* Google Sign In */}
      <Button
        onClick={handleGoogleSignIn}
        variant="outline"
        className="w-full mb-6 font-campton py-6 border-2 hover:bg-gray-50"
      >
        <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24">
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
          />
          <path
            fill="#EA4335"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
          />
        </svg>
        Continue with Google
      </Button>

      {/* Divider */}
      <div className="relative my-6">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-[#E0E0E0]" />
        </div>
        <div className="relative flex justify-center">
          <span className="bg-white px-4 font-campton text-[#868686] text-sm">
            or sign up with email
          </span>
        </div>
      </div>

      {/* Form */}
      <div className="space-y-4">
        {/* Email */}
        <div>
          <Label className="font-campton text-[#222021] text-sm mb-2 block">
            Email Address*
          </Label>
          <Input
            type="email"
            placeholder="Enter email address"
            value={formData.email}
            onChange={(e) => handleInputChange("email", e.target.value)}
            className={`font-campton ${errors.email ? "border-red-500" : ""}`}
          />
          {errors.email && (
            <p className="text-red-500 text-xs mt-1 font-campton">
              {errors.email}
            </p>
          )}
        </div>

        {/* Phone Number (signup only) */}
        {mode === "signup" && (<div>
          <Label className="font-campton text-[#222021] text-sm mb-2 block">
            Phone Number*
          </Label>
          <PhoneInput
            value={formData.phoneNumber}
            onChange={(value) => handleInputChange("phoneNumber", value)}
            error={!!errors.phoneNumber}
          />
          {errors.phoneNumber && (
            <p className="text-red-500 text-xs mt-1 font-campton">
              {errors.phoneNumber}
            </p>
          )}
        </div>)}

        {/* Password */}
        <div>
          <Label className="font-campton text-[#222021] text-sm mb-2 block">
            Password*
          </Label>
          <div className="relative">
            <Input
              type={showPassword ? "text" : "password"}
              placeholder="**********"
              value={formData.password}
              onChange={(e) => handleInputChange("password", e.target.value)}
              className={`font-campton pr-10 bg-transparent ${
                errors.password ? "border-red-500" : ""
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#868686] hover:text-[#222021]"
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Password Requirements */}
          {formData.password && (
            <div className="mt-2 space-y-1">
              <p className="font-campton text-[#222021] text-xs font-semibold">
                Password Requirements
              </p>
              <div className="space-y-0.5">
                <p
                  className={`font-campton text-xs flex items-center gap-1 ${
                    passwordRequirements.length
                      ? "text-green-600"
                      : "text-[#868686]"
                  }`}
                >
                  {passwordRequirements.length ? "✓" : "✗"} At least 8
                  characters
                </p>
                <p
                  className={`font-campton text-xs flex items-center gap-1 ${
                    passwordRequirements.uppercase
                      ? "text-green-600"
                      : "text-[#868686]"
                  }`}
                >
                  {passwordRequirements.uppercase ? "✓" : "✗"} Contains
                  uppercase letter
                </p>
                <p
                  className={`font-campton text-xs flex items-center gap-1 ${
                    passwordRequirements.number
                      ? "text-green-600"
                      : "text-[#868686]"
                  }`}
                >
                  {passwordRequirements.number ? "✓" : "✗"} Contains number
                </p>
                <p
                  className={`font-campton text-xs flex items-center gap-1 ${
                    passwordRequirements.lowercase
                      ? "text-green-600"
                      : "text-[#868686]"
                  }`}
                >
                  {passwordRequirements.lowercase ? "✓" : "✗"} Contains
                  lowercase letter
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Confirm Password (signup only) */}
        {mode === "signup" && (<div>
          <Label className="font-campton text-[#222021] text-sm mb-2 block">
            Confirm Password*
          </Label>
          <div className="relative">
            <Input
              type={showConfirmPassword ? "text" : "password"}
              placeholder="**********"
              value={formData.confirmPassword}
              onChange={(e) =>
                handleInputChange("confirmPassword", e.target.value)
              }
              className={`font-campton pr-10 ${
                errors.confirmPassword ? "border-red-500" : ""
              }`}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#868686] hover:text-[#222021]"
            >
              {showConfirmPassword ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
          {errors.confirmPassword && (
            <p className="text-red-500 text-xs mt-1 font-campton">
              {errors.confirmPassword}
            </p>
          )}
        </div>)}

        {/* Terms Checkbox (signup only) */}
        {mode === "signup" && (<><div className="flex items-start gap-2">
          <Checkbox
            id="terms"
            checked={formData.agreedToTerms}
            onCheckedChange={(checked) =>
              setFormData((prev) => ({
                ...prev,
                agreedToTerms: checked as boolean,
              }))
            }
            className="mt-1"
          />
          <label
            htmlFor="terms"
            className="font-campton text-[#222021] text-sm cursor-pointer"
          >
            I agree to the{" "}
            <Link href="/terms" className="text-[#FF7C36] hover:underline">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="text-[#FF7C36] hover:underline">
              Privacy Policy
            </Link>
          </label>
        </div>
        {errors.terms && (
          <p className="text-red-500 text-xs mt-1 font-campton">
            {errors.terms}
          </p>
        )}
        </>)}

        {/* Submit Button */}
        <Button
          disabled={submitting}
          onClick={handleContinue}
          className="w-full bg-[#FF7C36] hover:bg-[#FF6B1F] text-white font-campton py-6 text-base mt-6"
        >
          {submitting ? "Please wait..." : mode === "login" ? "Log In & Continue" : "Create Account"}
        </Button>
      </div>
    </div>
  );
};

export default RegisterStep;
