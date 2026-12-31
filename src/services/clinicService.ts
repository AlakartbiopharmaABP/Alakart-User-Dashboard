import { supabase } from "../lib/supabase";

/* =========================================================
   TYPES
========================================================= */

export type PracticeType = "clinic" | "telemedicine" | "both";

export type AppointmentType = Exclude<PracticeType, "both">;

export type DoctorAvailabilitySlot = {
  id: string;
  doctor_id: string;
  slot_date: string;
  start_time: string;
  end_time: string;
  practice_type: PracticeType;
};

export type ClinicDoctor = {
  id: string;
  name: string | null;
  profilePhotoUrl: string | null;
  city: string | null;
  state: string | null;
  medicalSystem: string;
  primarySpecialty: string | null;
  primaryDegree: string;
  pgQualification: string | null;
  additionalQualifications: string | null;
  yearsOfExperience: number;
  consultationDurationMinutes: number;
  consultationFee: number;
  verificationStatus: string | null;
  practiceTypes: PracticeType[];
  availability: DoctorAvailabilitySlot[];
  availabilityLoadError?: string;
};

export type CreateAppointmentInput = {
  doctorId: string;
  availabilityId: string;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  appointmentType: AppointmentType;
};

export type AppointmentPaymentOrder = {
  razorpay_order_id: string;
  amount: number;
  amount_rupees: number;
  currency: string;
  key_id: string;
  appointment_id: string;
  order_row_id: string;
  doctor_name: string;
};

export type VerifyAppointmentPaymentInput = {
  appointmentId: string;
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

export type PatientAppointment = {
  id: string;
  doctorId: string;
  doctorName: string | null;
  doctorProfilePhotoUrl: string | null;
  specialty: string | null;
  appointmentDate: string;
  startTime: string;
  endTime: string;
  appointmentType: string;
  status: string;
  paymentStatus: string;
  consultationFee: number;
};

/* =========================================================
   DATABASE TYPES
========================================================= */

type Relation<T> = T | T[] | null;

type PatientAppointmentRow = {
  id: string;
  doctor_id: string;
  appointment_date: string;
  start_time: string;
  end_time: string;
  appointment_type: string;
  status: string;
  payment_status: string;
  consultation_fee: number | string;
  doctor_profiles: Relation<{
    profile_photo_url: string | null;
    primary_specialty: string | null;
    user_profiles: Relation<{
      full_name: string | null;
    }>;
  }>;
};

type DoctorProfileRow = {
  id: string;
  profile_photo_url: string | null;
  city: string | null;
  state: string | null;
  medical_system: string;
  primary_specialty: string | null;
  primary_degree: string;
  pg_qualification: string | null;
  additional_qualifications: string | null;
  years_of_experience: number;
  consultation_duration_minutes: number;
  consultation_fee: number | string;
  verification_status: string | null;
  user_profiles: Relation<{
    full_name: string | null;
  }>;
  doctor_practice_settings: Relation<{
    practice_type: PracticeType;
  }>;
};

/* =========================================================
   HELPERS
========================================================= */

function firstRelation<T>(relation: Relation<T>): T | null {
  return Array.isArray(relation) ? relation[0] ?? null : relation;
}

function isValidPracticeType(practiceType: unknown): practiceType is PracticeType {
  return practiceType === "clinic" ||
    practiceType === "telemedicine" ||
    practiceType === "both";
}

function istDateKey(date = new Date()): string {
  const dateParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    dateParts.find((item) => item.type === type)?.value ?? "";

  return `${part("year")}-${part("month")}-${part("day")}`;
}

async function getAuthenticatedUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();

  if (error) {
    throw new Error(error.message);
  }

  if (!data.user) {
    throw new Error("Sign in before booking an appointment.");
  }

  return data.user.id;
}

let pendingPatientAppointmentsRequest: {
  patientId: string;
  limit: number | null;
  promise: Promise<PatientAppointment[]>;
} | null = null;

async function getEdgeFunctionErrorMessage(
  error: { message: string; context?: Response },
): Promise<string> {
  let message = error.message;

  if (error.context) {
    try {
      const body = await error.context.clone().json();

      message = body.error || body.message || message;
    } catch {
      try {
        const text = await error.context.clone().text();
        if (text.trim()) {
          message = text;
        }
      } catch {
        // Keep original error message.
      }
    }
  }

  return message;
}

/* =========================================================
   CREATE APPOINTMENT + RAZORPAY ORDER

   Edge Function:
   create-appointment-order

   Appointment reservation and order creation
   should happen on the backend.
========================================================= */

export async function createPatientAppointment(
  input: CreateAppointmentInput,
): Promise<AppointmentPaymentOrder> {
  await getAuthenticatedUserId();

  if (!input.doctorId || !input.availabilityId) {
    throw new Error("Doctor and availability slot are required.");
  }

  if (!input.appointmentDate || !input.startTime) {
    throw new Error("Appointment date and start time are required.");
  }

  const { data, error } = await supabase.functions.invoke(
    "create-appointment-order",
    {
      body: {
        doctorId: input.doctorId,
        availabilityId: input.availabilityId,
        appointmentDate: input.appointmentDate,
        startTime: input.startTime,
        endTime: input.endTime,
        appointmentType: input.appointmentType,
        consultationMode: input.appointmentType,
      },
    },
  );

  if (error) {
    const message = await getEdgeFunctionErrorMessage(error);
    console.error("Create appointment order failed:", message);

    throw new Error(message);
  }

  if (
    !data?.razorpay_order_id ||
    !data?.appointment_id ||
    !data?.key_id
  ) {
    throw new Error(
      data?.error || "Invalid payment order response from server.",
    );
  }

  return data as AppointmentPaymentOrder;
}

/* =========================================================
   CREATE PAYMENT ORDER

   Existing Clinic UI may use this function.
   It should not create a second order for the same appointment.

   Pass the appointment ID only if your Edge Function
   supports appointment-based order creation.
========================================================= */

export async function createAppointmentPaymentOrder(
  appointmentId: string,
): Promise<AppointmentPaymentOrder> {
  await getAuthenticatedUserId();

  if (!appointmentId) {
    throw new Error("Appointment ID is required.");
  }

  const { data, error } = await supabase.functions.invoke(
    "create-appointment-order",
    {
      body: {
        appointment_id: appointmentId,
      },
    },
  );

  if (error) {
    const message = await getEdgeFunctionErrorMessage(error);

    throw new Error(message);
  }

  if (
    !data?.razorpay_order_id ||
    !data?.appointment_id ||
    !data?.key_id
  ) {
    throw new Error(
      data?.error || "Invalid payment order response from server.",
    );
  }

  return data as AppointmentPaymentOrder;
}

/* =========================================================
   VERIFY RAZORPAY PAYMENT

   Edge Function:
   verify-appointment-payment
========================================================= */

export async function verifyAppointmentPayment(
  input: VerifyAppointmentPaymentInput,
): Promise<{ success: boolean; message?: string }> {
  await getAuthenticatedUserId();

  const { data, error } = await supabase.functions.invoke(
    "verify-appointment-payment",
    {
      body: {
        appointment_id: input.appointmentId,
        razorpay_order_id: input.razorpay_order_id,
        razorpay_payment_id: input.razorpay_payment_id,
        razorpay_signature: input.razorpay_signature,
      },
    },
  );

  if (error) {
    const message = await getEdgeFunctionErrorMessage(error);

    console.error("Payment verification failed:", message);

    throw new Error(message);
  }

  if (data?.success !== true) {
    throw new Error(
      data?.message || "Payment verification failed.",
    );
  }

  return data;
}

/* =========================================================
   GET PATIENT APPOINTMENTS
========================================================= */

export async function getMyAppointments(
  limit?: number
): Promise<PatientAppointment[]> {
  if (limit !== undefined && (!Number.isSafeInteger(limit) || limit < 0)) {
    throw new RangeError("Appointment limit must be a non-negative integer.");
  }

  const patientId = await getAuthenticatedUserId();
  const requestLimit = limit ?? null;

  if (
    pendingPatientAppointmentsRequest?.patientId === patientId &&
    pendingPatientAppointmentsRequest.limit === requestLimit
  ) {
    return pendingPatientAppointmentsRequest.promise;
  }

  const request = (async () => {
    let appointmentsQuery = supabase
      .from("appointments")
      .select(`
        id,
        doctor_id,
        appointment_date,
        start_time,
        end_time,
        appointment_type,
        status,
        payment_status,
        consultation_fee,
        doctor_profiles!appointments_doctor_id_fkey(
          profile_photo_url,
          primary_specialty,
          user_profiles!doctor_profiles_id_fkey(full_name)
        )
      `)
      .eq("patient_id", patientId)
      .order("appointment_date", { ascending: false })
      .order("start_time", { ascending: false });

    if (requestLimit !== null) {
      appointmentsQuery = appointmentsQuery.limit(requestLimit);
    }

    const { data, error } = await appointmentsQuery;

    if (error) {
      console.error(
        "Failed to fetch patient appointments:",
        error.message,
      );

      throw new Error(error.message);
    }

    return ((data ?? []) as unknown as PatientAppointmentRow[]).map(
      (row) => {
        const doctor = firstRelation(row.doctor_profiles);

        const appointmentType = row.appointment_type
          .toLowerCase()
          .trim();

        return {
          id: row.id,
          doctorId: row.doctor_id,
          doctorName:
            firstRelation(doctor?.user_profiles ?? null)?.full_name ??
            null,
          doctorProfilePhotoUrl: doctor?.profile_photo_url ?? null,
          specialty: doctor?.primary_specialty ?? null,
          appointmentDate: row.appointment_date,
          startTime: row.start_time,
          endTime: row.end_time,
          appointmentType: [
            "clinic",
            "in_person",
            "in-person",
            "offline",
          ].includes(appointmentType)
            ? "clinic"
            : appointmentType === "telemedicine"
              ? "telemedicine"
              : row.appointment_type,
          status: row.status,
          paymentStatus: row.payment_status,
          consultationFee: Number(row.consultation_fee),
        };
      },
    );
  })();

  let sharedRequest: Promise<PatientAppointment[]>;
  sharedRequest = request.finally(() => {
    if (pendingPatientAppointmentsRequest?.promise === sharedRequest) {
      pendingPatientAppointmentsRequest = null;
    }
  });
  pendingPatientAppointmentsRequest = {
    patientId,
    limit: requestLimit,
    promise: sharedRequest,
  };

  return sharedRequest;
}

/* =========================================================
   GET CLINIC DOCTORS + AVAILABLE SLOTS
========================================================= */

export async function getClinicDoctors(): Promise<ClinicDoctor[]> {
  const { data, error } = await supabase
    .from("doctor_profiles")
    .select(`
      id,
      profile_photo_url,
      city,
      state,
      medical_system,
      primary_specialty,
      primary_degree,
      pg_qualification,
      additional_qualifications,
      years_of_experience,
      consultation_duration_minutes,
      consultation_fee,
      verification_status,
      user_profiles!doctor_profiles_id_fkey(full_name),
      doctor_practice_settings!doctor_practice_settings_doctor_id_fkey(
        practice_type
      )
    `)
    .eq("verification_status", "approved")
    .order("created_at", { ascending: false });

  if (error) {
    console.error(
      "Failed to fetch doctor profiles:",
      error.message,
    );

    throw new Error(error.message);
  }

  const rows = (data ?? []) as unknown as DoctorProfileRow[];

  if (rows.length === 0) {
    return [];
  }

  const doctorIds = rows.map((doctor) => doctor.id);

  let availabilityLoadError: string | undefined;
  let slots: DoctorAvailabilitySlot[] = [];

  try {
    const { data: slotData, error: slotError } = await supabase
      .from("doctor_availability_slots")
      .select(`
        id,
        doctor_id,
        slot_date,
        start_time,
        end_time,
        practice_type
      `)
      .in("doctor_id", doctorIds)
      .eq("is_booked", false)
      .gte("slot_date", istDateKey())
      .order("slot_date", { ascending: true })
      .order("start_time", { ascending: true });

    if (slotError) {
      throw slotError;
    }

    slots = (slotData ?? []) as DoctorAvailabilitySlot[];
  } catch (error: unknown) {
    availabilityLoadError =
      error instanceof Error ? error.message : "Unknown availability error.";
    console.error("Failed to fetch doctor availability:", error);
  }

  return rows.map((doctor) => {
    const practiceSetting = firstRelation(
      doctor.doctor_practice_settings,
    );

    return {
      id: doctor.id,
      name:
        firstRelation(doctor.user_profiles)?.full_name ?? null,
      profilePhotoUrl: doctor.profile_photo_url,
      city: doctor.city,
      state: doctor.state,
      medicalSystem: doctor.medical_system,
      primarySpecialty: doctor.primary_specialty,
      primaryDegree: doctor.primary_degree,
      pgQualification: doctor.pg_qualification,
      additionalQualifications:
        doctor.additional_qualifications,
      yearsOfExperience: doctor.years_of_experience,
      consultationDurationMinutes:
        doctor.consultation_duration_minutes,
      consultationFee: Number(doctor.consultation_fee),
      verificationStatus: doctor.verification_status,
      practiceTypes: practiceSetting
        ? [practiceSetting.practice_type]
        : [],
      availabilityLoadError,
      availability: slots.filter((slot) => {
        if (slot.doctor_id !== doctor.id) return false;
        if (!isValidPracticeType(slot.practice_type)) return false;

        if (!practiceSetting) {
          return true;
        }

        return practiceSetting.practice_type === "both" ||
          practiceSetting.practice_type === slot.practice_type;
      }),
    };
  });
}


// import { supabase } from "../lib/supabase";

// export type PracticeType = "clinic" | "telemedicine" | "both";

// export type DoctorAvailabilitySlot = {
//   id: string;
//   doctor_id: string;
//   slot_date: string;
//   start_time: string;
//   end_time: string;
//   practice_type: Exclude<PracticeType, "both">;
// };

// export type ClinicDoctor = {
//   id: string;
//   name: string | null;
//   profilePhotoUrl: string | null;
//   city: string | null;
//   state: string | null;
//   medicalSystem: string;
//   primarySpecialty: string | null;
//   primaryDegree: string;
//   pgQualification: string | null;
//   additionalQualifications: string | null;
//   yearsOfExperience: number;
//   consultationDurationMinutes: number;
//   consultationFee: number;
//   verificationStatus: string | null;
//   practiceTypes: PracticeType[];
//   availability: DoctorAvailabilitySlot[];
// };

// export type CreateAppointmentInput = {
//   doctorId: string;
//   availabilityId: string;
//   appointmentDate: string;
//   startTime: string;
//   endTime: string;
//   appointmentType: Exclude<PracticeType, "both">;
//   consultationFee: number;
// };

// export type CreateAppointmentResult = {
//   appointmentId: string;
//   availabilityMarkedBooked: boolean;
//   availabilityWarning: string;
// };
// export type VerifyAppointmentPaymentInput = {
//   appointmentId: string;
//   razorpay_order_id: string;
//   razorpay_payment_id: string;
//   razorpay_signature: string;
// };

// export type PatientAppointment = {
//   id: string;
//   doctorId: string;
//   doctorName: string | null;
//   specialty: string | null;
//   appointmentDate: string;
//   startTime: string;
//   endTime: string;
//   appointmentType: string;
//   status: string;
//   paymentStatus: string;
//   consultationFee: number;
// };

// type PatientAppointmentRow = {
//   id: string;
//   doctor_id: string;
//   appointment_date: string;
//   start_time: string;
//   end_time: string;
//   appointment_type: string;
//   status: string;
//   payment_status: string;
//   consultation_fee: number | string;
//   doctor_profiles: Relation<{
//     primary_specialty: string | null;
//     user_profiles: Relation<{ full_name: string | null }>;
//   }>;
// };

// type Relation<T> = T | T[] | null;

// type DoctorProfileRow = {
//   id: string;
//   profile_photo_url: string | null;
//   city: string | null;
//   state: string | null;
//   medical_system: string;
//   primary_specialty: string | null;
//   primary_degree: string;
//   pg_qualification: string | null;
//   additional_qualifications: string | null;
//   years_of_experience: number;
//   consultation_duration_minutes: number;
//   consultation_fee: number | string;
//   verification_status: string | null;
//   user_profiles: Relation<{ full_name: string | null }>;
//   doctor_practice_settings: Relation<{ practice_type: PracticeType }>;
// };

// function firstRelation<T>(relation: Relation<T>): T | null {
//   return Array.isArray(relation) ? relation[0] ?? null : relation;
// }

// function localDateKey(date = new Date()) {
//   const year = date.getFullYear();
//   const month = String(date.getMonth() + 1).padStart(2, "0");
//   const day = String(date.getDate()).padStart(2, "0");
//   return `${year}-${month}-${day}`;
// }

// async function getAuthenticatedUserId() {
//   const { data, error } = await supabase.auth.getUser();
//   if (error) throw new Error(error.message);
//   if (!data.user) throw new Error("Sign in before booking an appointment.");
//   return data.user.id;
// }

// // export async function createPatientAppointment(
// //   input: CreateAppointmentInput,
// // ): Promise<CreateAppointmentResult> {
// //   if (input.appointmentType !== "telemedicine") {
// //     throw new Error(
// //       "This booking function supports telemedicine appointments only.",
// //     );
// //   }

// //   const { data, error } = await supabase.rpc(
// //     "book_telemedicine_appointment",
// //     {
// //       p_availability_id: input.availabilityId,
// //     },
// //   );

// //   if (error) {
// //     throw new Error(error.message);
// //   }

// //   if (typeof data !== "string" || !data) {
// //     throw new Error(
// //       "Appointment booking failed. Please try again.",
// //     );
// //   }

// //   return {
// //     appointmentId: data,
// //     availabilityMarkedBooked: true,
// //     availabilityWarning: "",
// //   };
// // }



// export async function createPatientAppointment(
//   input: CreateAppointmentInput,
// ): Promise<CreateAppointmentResult> {
//   // 1. Get authenticated patient ID
//   const patientId = await getAuthenticatedUserId();

//   // 2. Telemedicine booking through Supabase RPC
//   // RPC handles slot booking and appointment creation atomically.
//   if (input.appointmentType === "telemedicine") {
//     const { data, error } = await supabase.rpc(
//       "book_telemedicine_appointment",
//       {
//         p_availability_id: input.availabilityId,
//       },
//     );

//     if (error) {
//       console.error("Telemedicine booking RPC failed:", error);
//       throw new Error(error.message);
//     }

//     if (!data) {
//       throw new Error("Appointment could not be created.");
//     }

//     return {
//       appointmentId: data as string,
//       availabilityMarkedBooked: true,
//       availabilityWarning: "",
//     };
//   }

//   // 3. Validate consultation fee for clinic booking
//   const fee = Number(input.consultationFee);

//   if (!Number.isFinite(fee) || fee <= 0) {
//     throw new Error("Invalid consultation fee.");
//   }

//   // 4. Check if the selected clinic time is already booked
//   const { data: existingAppointment, error: duplicateError } =
//     await supabase
//       .from("appointments")
//       .select("id")
//       .eq("doctor_id", input.doctorId)
//       .eq("appointment_date", input.appointmentDate)
//       .eq("start_time", input.startTime)
//       .not("status", "in", '("cancelled","rejected")')
//       .limit(1)
//       .maybeSingle();

//   if (duplicateError) {
//     throw new Error(duplicateError.message);
//   }

//   if (existingAppointment) {
//     throw new Error(
//       "This time slot is already booked. Please select another slot.",
//     );
//   }

//   // 5. Clinic appointment types
//   const appointmentTypes = ["in_person", "offline", "clinic"];

//   let appointmentId: string | null = null;
//   let insertErrorMessage = "";

//   // 6. Create clinic appointment
//   for (const appointmentType of appointmentTypes) {
//     const { data, error } = await supabase
//       .from("appointments")
//       .insert({
//         doctor_id: input.doctorId,
//         patient_id: patientId,
//         appointment_date: input.appointmentDate,
//         start_time: input.startTime,
//         end_time: input.endTime || null,
//         consultation_fee: fee,
//         appointment_type: appointmentType,
//         status: "pending",
//         payment_status: "pending",
//       })
//       .select("id")
//       .single();

//     if (!error && data) {
//       appointmentId = data.id;
//       break;
//     }

//     insertErrorMessage = error?.message ?? "Appointment creation failed.";

//     const isAppointmentTypeError =
//       error?.code === "23514" &&
//       insertErrorMessage
//         .toLowerCase()
//         .includes("appointment_type");

//     if (!isAppointmentTypeError) {
//       if (error?.code === "23505") {
//         throw new Error(
//           "This time slot is already booked. Please select another slot.",
//         );
//       }

//       throw new Error(insertErrorMessage);
//     }
//   }

//   if (!appointmentId) {
//     throw new Error(
//       insertErrorMessage || "Unable to create appointment.",
//     );
//   }

//  const { data: bookedSlot, error: slotError } = await supabase
//   .from("doctor_availability_slots")
//   .update({ is_booked: true })
//   .eq("id", input.availabilityId)
//   .eq("doctor_id", input.doctorId)
//   .eq("is_booked", false)
//   .select("id, practice_type, is_booked")
//   .maybeSingle();

// console.log("Selected availability ID:", input.availabilityId);
// console.log("Selected doctor ID:", input.doctorId);
// console.log("Clinic slot update result:", bookedSlot);
// console.log("Clinic slot update error:", slotError);

// if (slotError || !bookedSlot) {
//   await supabase
//     .from("appointments")
//     .update({ status: "cancelled" })
//     .eq("id", appointmentId)
//     .eq("patient_id", patientId);

//   throw new Error(
//     slotError?.message ||
//       "Slot update avvaledu. Availability ID, practice type, and RLS permissions check cheyyali.",
//   );
// }

// return {
//   appointmentId,
//   availabilityMarkedBooked: true,
//   availabilityWarning: "",
// };

// // const { error: slotError } = await supabase
// //     .from("doctor_availability_slots")
// //     .update({ is_booked: true })
// //     .eq("doctor_id", input.doctorId)
// //     .eq("slot_date", input.appointmentDate)
// //     .eq("start_time", input.startTime)
// //     .eq("practice_type", "clinic");

// //   if (slotError) {
// //     console.error("Clinic slot update failed:", slotError.message);
// //   }

// //   // 8. Return appointment ID for the existing payment flow
// //   return {
// //     appointmentId,
// //     availabilityMarkedBooked: !slotError,
// //     availabilityWarning: slotError?.message ?? "",
// //   };
// }



// export type AppointmentPaymentOrder = {
//   razorpay_order_id: string;
//   amount: number;
//   amount_rupees: number;
//   currency: string;
//   key_id: string;
//   appointment_id: string;
//   order_row_id: string;
//   doctor_name: string;
// };


// export async function createAppointmentPaymentOrder(
//   appointmentId: string,
// ): Promise<AppointmentPaymentOrder> {
//   const { data: appointment, error: appointmentError } = await supabase
//     .from("appointments")
//     .select("doctor_id, appointment_date, start_time")
//     .eq("id", appointmentId)
//     .single();

//   if (appointmentError || !appointment) {
//     throw new Error(
//       appointmentError?.message || "Appointment not found.",
//     );
//   }

//   const { data, error } = await supabase.functions.invoke(
//     "create-appointment-order",
//     {
//       body: {
//         appointmentId,
//         doctorId: appointment.doctor_id,
//         appointmentDate: appointment.appointment_date,
//         startTime: appointment.start_time,
//       },
//     },
//   );

//   if (error) {
//     const response = (error as { context?: Response }).context;
//     let details = error.message;

//     if (response) {
//       try {
//         const body = await response.clone().json();
//         details = body.error || body.message || JSON.stringify(body);
//       } catch {
//         details = await response.clone().text().catch(() => details);
//       }
//     }

//     console.error("Payment order creation failed:", details);
//     throw new Error(details);
//   }

//   if (!data?.razorpay_order_id || !data?.key_id) {
//     throw new Error(
//       data?.error || "Invalid payment order response from server.",
//     );
//   }

//   return data as AppointmentPaymentOrder;
// }

// export async function verifyAppointmentPayment(
//   input: VerifyAppointmentPaymentInput,
// ): Promise<{ success: boolean; message?: string }> {
//   // const { data, error } = await supabase.functions.invoke(
//   //   "verify-appointment-payment",
//   //   {
//   //     body: input,
//   //   },
//   // );
//   const { data, error } = await supabase.functions.invoke(
//     "verify-appointment-payment",
//     {
//       body: {
//         appointment_id: input.appointmentId,
//         razorpay_order_id: input.razorpay_order_id,
//         razorpay_payment_id: input.razorpay_payment_id,
//         razorpay_signature: input.razorpay_signature,
//       },
//     },
//   );

//   if (error) {
//     const response = (error as { context?: Response }).context;
//     let message = error.message;

//     if (response) {
//       try {
//         const body = await response.clone().json();
//         message = body.error || body.message || message;
//       } catch {
//         // Keep the original error message.
//       }
//     }

//     throw new Error(message);
//   }

//   if (data?.success !== true) {
//     throw new Error(data?.message || "Payment verification failed.");
//   }

//   return data;
// }


// export async function getMyAppointments(): Promise<PatientAppointment[]> {
//   const patientId = await getAuthenticatedUserId();
//   const { data, error } = await supabase
//     .from("appointments")
//     .select(`
//       id,
//       doctor_id,
//       appointment_date,
//       start_time,
//       end_time,
//       appointment_type,
//       status,
//       payment_status,
//       consultation_fee,
//       doctor_profiles!appointments_doctor_id_fkey(
//         primary_specialty,
//         user_profiles!doctor_profiles_id_fkey(full_name)
//       )
//     `)
//     .eq("patient_id", patientId)
//     .order("appointment_date", { ascending: false })
//     .order("start_time", { ascending: false });

//   if (error) {
//     console.error("Failed to fetch patient appointments:", error.message);
//     throw new Error(error.message);
//   }

//   return ((data ?? []) as unknown as PatientAppointmentRow[]).map((row) => {
//     const doctor = firstRelation(row.doctor_profiles);

//     return {
//       id: row.id,
//       doctorId: row.doctor_id,
//       doctorName: firstRelation(doctor?.user_profiles ?? null)?.full_name ?? null,
//       specialty: doctor?.primary_specialty ?? null,
//       appointmentDate: row.appointment_date,
//       startTime: row.start_time,
//       endTime: row.end_time,
//       appointmentType:
//   ["clinic", "in_person", "in-person", "offline"].includes(
//     row.appointment_type.toLowerCase().trim(),
//   )
//     ? "clinic"
//     : row.appointment_type.toLowerCase().trim() === "telemedicine"
//       ? "telemedicine"
//       : row.appointment_type,
//       status: row.status,
//       paymentStatus: row.payment_status,
//       consultationFee: Number(row.consultation_fee),
//     };
//   });
// }

// export async function getClinicDoctors(): Promise<ClinicDoctor[]> {
//   const { data, error } = await supabase
//     .from("doctor_profiles")
//     .select(`
//       id,
//       profile_photo_url,
//       city,
//       state,
//       medical_system,
//       primary_specialty,
//       primary_degree,
//       pg_qualification,
//       additional_qualifications,
//       years_of_experience,
//       consultation_duration_minutes,
//       consultation_fee,
//       verification_status,
//       user_profiles!doctor_profiles_id_fkey(full_name),
//       doctor_practice_settings!doctor_practice_settings_doctor_id_fkey(practice_type)
//     `)
//     .order("created_at", { ascending: false });
//      console.log("Doctor profiles response:", { data, error });

//   if (error) {
//     console.error("Failed to fetch doctor profiles:", error.message);
//     throw new Error(error.message);
//   }

//   const rows = (data ?? []) as unknown as DoctorProfileRow[];
//   if (rows.length === 0) {
//     return [];
//   }

//   const doctorIds = rows.map((doctor) => doctor.id);
//   const { data: slotData, error: slotError } = await supabase
//     .from("doctor_availability_slots")
//     .select("id, doctor_id, slot_date, start_time, end_time, practice_type")
//     .in("doctor_id", doctorIds)
//     .eq("is_booked", false)
//     .gte("slot_date", localDateKey())
//     .order("slot_date", { ascending: true })
//     .order("start_time", { ascending: true });

//     console.log("Doctor availability response:", {
//   data: slotData,
//   error: slotError,
// });

//   if (slotError) {
//     console.error("Failed to fetch doctor availability:", slotError.message);
//     throw new Error(slotError.message);
//   }

  
//   const { data: appointmentData, error: appointmentError } = await supabase
//     .from("appointments")
//     .select("doctor_id, appointment_date, start_time, status, appointment_type")
//     .in("doctor_id", doctorIds)
//     .eq("appointment_type", "telemedicine")
//     .in("status", ["pending", "confirmed", "completed"]);

//   if (appointmentError) {
//     console.error("Failed to fetch booked appointments:", appointmentError.message);
//     throw new Error(appointmentError.message);
//   }
//   console.log("Booked appointments response:", {
//   data: appointmentData,
//   error: appointmentError,
// });

//   // const appointmentKeys = new Set(
//   //   (appointmentData ?? []).map((appointment) =>
//   //     `${appointment.doctor_id}|${appointment.appointment_date}|${appointment.start_time}`,
//   //   ),
//   // );
//   const appointmentKeys = new Set(
//   (appointmentData ?? []).map((appointment) =>
//     `${appointment.doctor_id}|${appointment.appointment_date}|${appointment.start_time.slice(0, 5)}`,
//   ),
// );
//   console.log("First appointment key:", [...appointmentKeys][0]);

// console.log(
//   "First slot key:",
//   slotData?.[0]
//     ? `${slotData[0].doctor_id}|${slotData[0].slot_date}|${slotData[0].start_time}`
//     : "No slots",
// );

// // console.log(
// //   "Matching slots count:",
// //   (slotData ?? []).filter((slot) =>
// //     appointmentKeys.has(
// //       `${slot.doctor_id}|${slot.slot_date}|${slot.start_time}`,
// //     ),
// //   ).length,
// // );
// console.log(
//   "Exact slot match test:",
//   (slotData ?? [])
//     .filter((slot) =>
//       (appointmentData ?? []).some(
//         (appointment) =>
//           appointment.doctor_id === slot.doctor_id &&
//           appointment.appointment_date === slot.slot_date &&
//           appointment.start_time.slice(0, 5) ===
//             slot.start_time.slice(0, 5),
//       ),
//     )
//     .map((slot) => ({
//       doctor_id: slot.doctor_id,
//       date: slot.slot_date,
//       time: slot.start_time,
//     })),
// );
// const testSlot = (slotData ?? []).find(
//   (slot) =>
//     slot.doctor_id === "70e4d7a2-ecb3-4959-b8a7-5616ddc0cc47" &&
//     slot.slot_date === "2026-10-16" &&
//     slot.start_time.startsWith("12:00"),
// );

// const testAppointment = (appointmentData ?? []).find(
//   (appointment) =>
//     appointment.doctor_id === "70e4d7a2-ecb3-4959-b8a7-5616ddc0cc47" &&
//     appointment.appointment_date === "2026-10-16" &&
//     appointment.start_time.startsWith("12:00"),
// );

// console.log("Specific slot:", testSlot);
// console.log("Specific appointment:", testAppointment);
// console.log(
//   "Appointments for Oct 16:",
//   (appointmentData ?? []).filter(
//     (appointment) => appointment.appointment_date === "2026-10-16",
//   ),
// );

// console.log(
//   "Available slots for Oct 16:",
//   (slotData ?? []).map((slot) => ({
//     doctor_id: slot.doctor_id,
//     slot_date: slot.slot_date,
//     start_time: slot.start_time,
//     practice_type: slot.practice_type,
//   })),
// );

//   // const slots = ((slotData ?? []) as DoctorAvailabilitySlot[]).filter(
//   //   (slot) =>
//   //     !appointmentKeys.has(
//   //       `${slot.doctor_id}|${slot.slot_date}|${slot.start_time}`,
//   //     ),
//   // );
//   const slots = ((slotData ?? []) as DoctorAvailabilitySlot[]).filter(
//   (slot) =>
//     !appointmentKeys.has(
//       `${slot.doctor_id}|${slot.slot_date}|${slot.start_time.slice(0, 5)}`,
//     ),
// );
//   console.log("Slot filtering result:", {
//   totalSlots: slotData?.length ?? 0,
//   bookedAppointments: appointmentData?.length ?? 0,
//   remainingSlots: slots.length,
//   remainingSlotsData: slots,
// });

//   return rows.map((doctor) => {
//     const practiceSetting = firstRelation(doctor.doctor_practice_settings);

//     return {
//       id: doctor.id,
//       name: firstRelation(doctor.user_profiles)?.full_name ?? null,
//       profilePhotoUrl: doctor.profile_photo_url,
//       city: doctor.city,
//       state: doctor.state,
//       medicalSystem: doctor.medical_system,
//       primarySpecialty: doctor.primary_specialty,
//       primaryDegree: doctor.primary_degree,
//       pgQualification: doctor.pg_qualification,
//       additionalQualifications: doctor.additional_qualifications,
//       yearsOfExperience: doctor.years_of_experience,
//       consultationDurationMinutes: doctor.consultation_duration_minutes,
//       consultationFee: Number(doctor.consultation_fee),
//       verificationStatus: doctor.verification_status,
//       practiceTypes: practiceSetting ? [practiceSetting.practice_type] : [],
//       availability: slots.filter(
//         (slot) =>
//           slot.doctor_id === doctor.id &&
//           (practiceSetting?.practice_type === "both" ||
//             practiceSetting?.practice_type === slot.practice_type),
//       ),
//     };
//   });
// }
