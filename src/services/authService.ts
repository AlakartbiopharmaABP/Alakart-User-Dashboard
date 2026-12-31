
import { supabase } from "../lib/supabase";

const PARTNER_ROLE_LABELS: Record<string, string> = {
  lab: "Lab",
  doctor: "Doctor",
  hospital: "Hospital",
  pharmacy: "Pharmacy",
};

export async function assertUserPortalAccess(): Promise<void> {
  const { data, error } = await supabase.rpc("get_my_portal_roles");
  if (error || !Array.isArray(data)) return;
  const roles = data as string[];
  const partnerRole = roles.find((r) => r in PARTNER_ROLE_LABELS);
  if (partnerRole && !roles.includes("user")) {
    await supabase.auth.signOut({ scope: "local" }).catch(() => {});
    throw new Error(
      `This email is already used as a ${PARTNER_ROLE_LABELS[partnerRole]} account. Please use a separate email for your User account.`
    );
  }
}

// REGISTER
export async function registerWithEmail(
  fullName: string,
  email: string,
  phone: string,
  age: number,
  state: string,
  district: string,
  mandal: string | null,
  gramPanchayat: string | null,
  gender: string,
  password: string,
  dateOfBirth?: string
) {
  const cleanName = fullName.trim();
  const cleanEmail = email.trim().toLowerCase();
  const cleanPhone = phone.trim();
  const cleanState = state.trim();
  const cleanDistrict = district.trim();
  const cleanMandal = mandal?.trim() || null;
  const cleanGramPanchayat = gramPanchayat?.trim() || null;
  const phoneDigits = cleanPhone.startsWith("+91")
    ? cleanPhone.slice(3)
    : cleanPhone;

  if (
    !cleanName ||
    !cleanEmail ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail) ||
    !/^\d{10}$/.test(phoneDigits) ||
    !Number.isInteger(age) ||
    age < 1 ||
    age > 120 ||
    !cleanState ||
    !cleanDistrict ||
    !gender ||
    !password
  ) {
    throw new Error("Please enter all valid registration details.");
  }

  if (dateOfBirth) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOfBirth);
    if (!match) {
      throw new Error("Please enter a valid date of birth.");
    }

    const [, yearText, monthText, dayText] = match;
    const year = Number(yearText);
    const month = Number(monthText);
    const day = Number(dayText);
    const birthDate = new Date(year, month - 1, day);
    const today = new Date();
    let calculatedAge = today.getFullYear() - year;
    if (
      today.getMonth() < month - 1 ||
      (today.getMonth() === month - 1 && today.getDate() < day)
    ) {
      calculatedAge -= 1;
    }

    if (
      birthDate.getFullYear() !== year ||
      birthDate.getMonth() !== month - 1 ||
      birthDate.getDate() !== day ||
      dateOfBirth > [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, "0"),
        String(today.getDate()).padStart(2, "0"),
      ].join("-") ||
      calculatedAge !== age
    ) {
      throw new Error("Please enter a valid date of birth and age.");
    }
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

  if (password.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password,
    options: {
      data: {
        full_name: cleanName,
        phone: `+91${phoneDigits}`,
        age,
        state: cleanState,
        district: cleanDistrict,
        mandal: cleanMandal,
        grama_panchayat: cleanGramPanchayat,
        gender,
        ...(dateOfBirth ? { date_of_birth: dateOfBirth } : {}),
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

  await assertUserPortalAccess();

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
        district: metadata.district,
        mandal: metadata.mandal ?? null,
        grama_panchayat: metadata.grama_panchayat ?? null,
        gender: metadata.gender,
        role: "user",
        status: "active",
      },
      { onConflict: "id" }
    );

  if (profileError) {
    console.error("Profile creation failed:", profileError.message);
    await supabase.auth.signOut({ scope: "local" }).catch(() => {});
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

  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
    throw new Error("Please enter a valid email address.");
  }
  if (!password) {
    throw new Error("Please enter your password.");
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

  await assertUserPortalAccess();

  return data;
}

export async function sendLoginOtp(email: string) {
  const cleanEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
    throw new Error("Please enter a valid email address.");
  }

  const { error } = await supabase.auth.signInWithOtp({
    email: cleanEmail,
    options: { shouldCreateUser: false },
  });
  if (error) throw error;
}

export async function verifyLoginOtp(email: string, token: string) {
  const cleanEmail = email.trim().toLowerCase();
  const cleanToken = token.trim();
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail) ||
    !/^\d{8}$/.test(cleanToken)
  ) {
    throw new Error("Please enter a valid email address and 8-digit code.");
  }

  const { data, error } = await supabase.auth.verifyOtp({
    email: cleanEmail,
    token: cleanToken,
    type: "email",
  });
  if (error) throw error;
  if (!data.user || !data.session) {
    throw new Error("Sign-in code verification did not return a valid session.");
  }

  await assertUserPortalAccess();

  return data;
}

export async function sendPasswordResetOTP(email: string) {
  const cleanEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
    throw new Error("Please enter a valid email address.");
  }

  const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
    redirectTo: `${window.location.origin}/reset-password`,
  });
  if (error) throw error;
}

export async function verifyPasswordResetOTP(email: string, token: string) {
  const cleanEmail = email.trim().toLowerCase();
  const cleanToken = token.trim();
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail) ||
    !/^\d{8}$/.test(cleanToken)
  ) {
    throw new Error("Please enter a valid email address and 8-digit code.");
  }

  const { data, error } = await supabase.auth.verifyOtp({
    email: cleanEmail,
    token: cleanToken,
    type: "recovery",
  });
  if (error) throw error;
  if (!data.user || !data.session) {
    throw new Error("Password recovery verification did not return a valid session.");
  }
  return data;
}

export async function updatePassword(password: string) {
  if (!password || password.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }

  const { data, error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
  if (!data.user) {
    throw new Error("Password update did not return a valid user.");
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

