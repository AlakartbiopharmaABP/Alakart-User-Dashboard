
import { supabase } from "../lib/supabase";

// REGISTER
export async function registerWithEmail(
  fullName: string,
  email: string,
  phone: string,
  age: number,
  state: string,
  gender: string,
  password: string
) {
  const cleanName = fullName.trim();
  const cleanEmail = email.trim().toLowerCase();
  const cleanPhone = phone.trim();
  const cleanState = state.trim();

  if (
    !cleanName ||
    !cleanEmail ||
    !cleanPhone ||
    !Number.isInteger(age) ||
    age < 1 ||
    age > 120 ||
    !cleanState ||
    !gender ||
    !password
  ) {
    throw new Error("Please enter all valid registration details.");
  }

  const allowedGenders = [
    "male",
    "female",
    "other",
    "prefer_not_to_say",
  ];

  if (!allowedGenders.includes(gender)) {
    throw new Error("Please select a valid gender.");
  }

  if (password.length < 8) {
    throw new Error("Password must be at least 8 characters.");
  }

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      data: {
        full_name: cleanName,
        phone: cleanPhone,
        age,
        state: cleanState,
        gender,
      },
    },
  });

  if (error) throw error;

  if (!data.user) {
    throw new Error("Registration failed. Please try again.");
  }

  // Email confirmation enabled unte session null ga untundhi.
  // OTP verify ayye varaku profile create cheyyamu.
  if (data.session) {
    // Confirmation disabled ayithe verification flow bypass avuthundhi.
    throw new Error(
      "Email verification is not enabled in Supabase. Please enable email confirmation."
    );
  }

  return data;
}

// VERIFY SIGNUP OTP
export async function verifySignupOtp(
  email: string,
  token: string
) {
  const cleanEmail = email.trim().toLowerCase();
  const cleanToken = token.trim();

  if (!cleanEmail || !/^\d{8}$/.test(cleanToken)) {
    throw new Error("Please enter the valid 8-digit verification code.");
  }

  const { data, error } = await supabase.auth.verifyOtp({
    email: cleanEmail,
    token: cleanToken,
    type: "signup",
  });

  if (error) throw error;

  if (!data.user) {
    throw new Error("Email verification failed. Please try again.");
  }

  const metadata = data.user.user_metadata ?? {};

  // Save profile only after successful email verification.
  const { error: profileError } = await supabase
    .from("user_profiles")
    .upsert(
      {
        id: data.user.id,
        full_name: metadata.full_name,
        email: cleanEmail,
        phone: metadata.phone,
        age: metadata.age,
        state: metadata.state,
        gender: metadata.gender,
        role: "user",
        status: "active",
      },
      { onConflict: "id" }
    );

  if (profileError) {
    console.error("Profile creation failed:", profileError.message);
    throw new Error(
      "Email verified, but profile creation failed: " +
      profileError.message
    );
  }

  // Verification tarvatha user Login page nunchi login avvali.
  const { error: signOutError } = await supabase.auth.signOut();

  if (signOutError) throw signOutError;

  return data;
}

// RESEND SIGNUP OTP
export async function resendSignupOtp(email: string) {
  const cleanEmail = email.trim().toLowerCase();

  if (!cleanEmail) {
    throw new Error("Email address is required.");
  }

  const { error } = await supabase.auth.resend({
    type: "signup",
    email: cleanEmail,
  });

  if (error) throw error;
}

// LOGIN
export async function loginWithEmail(
  email: string,
  password: string
) {
  const cleanEmail = email.trim().toLowerCase();

  if (!cleanEmail || !password) {
    throw new Error("Please enter email and password.");
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });

  if (error) {
    if (error.message.toLowerCase().includes("email not confirmed")) {
      throw new Error(
        "Please verify your email before logging in."
      );
    }

    console.error("Supabase login failed:", {
      message: error.message,
      code: error.code,
    });

    throw error;
  }

  if (!data.user || !data.session) {
    throw new Error("Login did not return a valid session.");
  }

  return data;
}

export async function getCurrentSession() {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();

  if (error) throw error;
  return session;
}

export async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser();

  if (error) return null;
  return data.user;
}

export async function logout() {
  const { error } = await supabase.auth.signOut();

  if (error) throw error;
}

