import { supabase } from "../lib/supabase";
export interface RazorpayOrder {
  razorpay_order_id: string;
  amount: number;
  amount_rupees: number;
  currency: string;
  key_id: string;
  appointment_id: string;
  order_row_id: string;
  doctor_name?: string;
}

interface RazorpayResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  handler: (response: RazorpayResponse) => void;
  modal?: { ondismiss?: () => void };
  theme?: { color?: string };
}

interface RazorpayInstance {
  open(): void;
  on(event: string, callback: (response: unknown) => void): void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

function loadRazorpay(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) {
      resolve();
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () =>
      window.Razorpay ? resolve() : reject(new Error("Razorpay unavailable"));
    script.onerror = () => reject(new Error("Razorpay script failed to load"));
    document.body.appendChild(script);
  });
}

export async function openAppointmentCheckout(
  order: RazorpayOrder
): Promise<void> {
  await loadRazorpay();

  if (!window.Razorpay) {
    throw new Error("Razorpay checkout is unavailable");
  }

  return new Promise((resolve, reject) => {
    let verificationStarted = false;

    const checkout = new window.Razorpay!({
      key: order.key_id,
      amount: order.amount,
      currency: order.currency,
      name: "Telemedicine Consultation",
      description: `Appointment with ${order.doctor_name ?? "Doctor"}`,
      order_id: order.razorpay_order_id,
      theme: { color: "#dc2626" },

      handler: async (response) => {
        verificationStarted = true;

        try {
          const { data, error } = await supabase.functions.invoke(
            "verify-appointment-payment",
            {
              body: {
                appointmentId: order.appointment_id,
                orderId: response.razorpay_order_id,
                paymentId: response.razorpay_payment_id,
                signature: response.razorpay_signature,
              },
            }
          );

          if (error) throw new Error(error.message);
          if (!data?.success) {
            throw new Error(data?.error ?? "Payment verification failed");
          }

          resolve();
        } catch (error) {
          reject(
            error instanceof Error
              ? error
              : new Error("Payment verification failed")
          );
        }
      },

      modal: {
        ondismiss: () => {
          if (!verificationStarted) {
            reject(new Error("Payment window closed before verification"));
          }
        },
      },
    });

    checkout.on("payment.failed", () => {
      reject(new Error("Payment failed. Please try again."));
    });

    checkout.open();
  });
}
