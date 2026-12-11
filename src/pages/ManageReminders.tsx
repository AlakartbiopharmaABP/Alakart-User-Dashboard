import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Clock3, Plus, Trash2 } from "lucide-react";
import Navbar from "../components/Navbar";
import { useAuth } from "../context/AuthContext";
import {
  addMedicineReminder,
  deleteMedicineReminder,
  getMedicineReminders,
} from "../services/homeService";
import type { MedicineReminder } from "../types/home";

type Frequency = "daily" | "weekly" | "custom";

export default function ManageReminders() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [reminders, setReminders] = useState<MedicineReminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [saveSucceeded, setSaveSucceeded] = useState(false);
  const [medicineName, setMedicineName] = useState("");
  const [time, setTime] = useState("");
  const [frequency, setFrequency] = useState<Frequency>("daily");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let isCurrent = true;

    async function loadReminders() {
      if (!user) {
        setLoadError("Sign in to manage your medicine reminders.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setLoadError("");
        const data = await getMedicineReminders(user.id);
        if (isCurrent) setReminders(data);
      } catch (error) {
        if (isCurrent) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "Unable to load your reminders. Please try again."
          );
        }
      } finally {
        if (isCurrent) setLoading(false);
      }
    }

    void loadReminders();
    return () => {
      isCurrent = false;
    };
  }, [user]);

  async function refreshReminders() {
    if (!user) return;

    const data = await getMedicineReminders(user.id);
    setReminders(data);
  }

  async function handleAddReminder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;

    try {
      setSaving(true);
      setActionError("");
      setSaveSucceeded(false);
      await addMedicineReminder(user.id, medicineName, time, frequency);
      await refreshReminders();
      setSaveSucceeded(true);
      setMedicineName("");
      setTime("");
      setFrequency("daily");
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Unable to add reminder."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteReminder(reminderId: string) {
    if (!user) return;

    try {
      setDeletingId(reminderId);
      setActionError("");
      await deleteMedicineReminder(reminderId, user.id);
      await refreshReminders();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Unable to delete reminder."
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="manage-reminders-page">
      <style>{`
        .manage-reminders-page {
          min-height: 100vh;
          background: #f7f9f4;
          color: #193b2a;
          font-family: Inter, Arial, Helvetica, sans-serif;
        }

        .manage-reminders-main {
          width: 100%;
          max-width: 1280px;
          margin: 0 auto;
          padding: 28px 44px 64px;
        }

        .manage-reminders-header {
          display: flex;
          align-items: center;
          gap: 18px;
          margin-bottom: 28px;
        }

        .manage-reminders-back {
          width: 46px;
          height: 46px;
          flex: 0 0 auto;
          display: grid;
          place-items: center;
          border: 1px solid #e1e8df;
          border-radius: 14px;
          background: white;
          color: var(--alakart-primary-green);
          cursor: pointer;
        }

        .manage-reminders-header h1 {
          margin: 0;
          font-size: 28px;
          line-height: 1.2;
        }

        .manage-reminders-header p {
          margin: 6px 0 0;
          color: #66786c;
        }

        .manage-reminders-sections {
          display: grid;
          gap: 22px;
        }

        .manage-reminders-card {
          padding: 24px;
          border: 1px solid #e5ebe4;
          border-radius: 20px;
          background: white;
          box-shadow: 0 3px 12px #0f28140a;
        }

        .manage-reminders-card h2 {
          margin: 0 0 18px;
          font-size: 21px;
        }

        .manage-reminders-list {
          display: grid;
          gap: 12px;
        }

        .manage-reminder-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          padding: 16px;
          border: 1px solid #e3e9e4;
          border-radius: 12px;
          background: #f8faf7;
        }

        .manage-reminder-name {
          margin: 0;
          font-weight: 750;
          overflow-wrap: anywhere;
        }

        .manage-reminder-meta {
          display: flex;
          flex-wrap: wrap;
          gap: 8px 16px;
          margin-top: 8px;
          color: #66786c;
          font-size: 14px;
        }

        .manage-reminder-meta span {
          display: inline-flex;
          align-items: center;
          gap: 5px;
        }

        .manage-reminder-delete {
          min-height: 40px;
          flex: 0 0 auto;
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 0 12px;
          border: 1px solid #f1cccc;
          border-radius: 10px;
          background: #fff0f0;
          color: #a52626;
          font: inherit;
          font-weight: 700;
          cursor: pointer;
        }

        .manage-reminder-delete:disabled,
        .manage-reminder-submit:disabled {
          opacity: .6;
          cursor: not-allowed;
        }

        .manage-reminders-empty,
        .manage-reminders-loading {
          margin: 0;
          color: #66786c;
          line-height: 1.6;
        }

        .manage-reminders-error {
          margin: 0 0 16px;
          padding: 12px 14px;
          border-radius: 10px;
          background: #fff0f0;
          color: #a52626;
          line-height: 1.5;
          overflow-wrap: anywhere;
        }

        .manage-reminders-success {
          display: flex;
          align-items: flex-start;
          gap: 12px;
          margin: 16px 0 0;
          padding: 14px 16px;
          border: 1px solid #b8dfc3;
          border-radius: 12px;
          background: #effaf2;
          color: #205b32;
          font-size: 15px;
          line-height: 1.55;
          overflow-wrap: anywhere;
        }

        .manage-reminders-success svg {
          flex: 0 0 auto;
          margin-top: 1px;
          color: #278344;
        }

        .manage-reminder-form {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0 18px;
        }

        .manage-reminder-form .manage-reminder-name-field,
        .manage-reminder-form .manage-reminder-form-error,
        .manage-reminder-form .manage-reminder-submit {
          grid-column: 1 / -1;
        }

        .manage-reminder-label {
          display: block;
          margin: 14px 0 7px;
          font-size: 14px;
          font-weight: 700;
        }

        .manage-reminder-input {
          width: 100%;
          height: 48px;
          padding: 0 13px;
          border: 1px solid #d8e2d9;
          border-radius: 10px;
          background: white;
          color: #193b2a;
          font: inherit;
        }

        .manage-reminder-input:focus {
          outline: 2px solid #a8d4b5;
          border-color: var(--alakart-primary-green);
        }

        .manage-reminder-submit {
          min-height: 48px;
          margin-top: 20px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          border: 0;
          border-radius: 10px;
          background: var(--alakart-primary-green);
          color: white;
          font: inherit;
          font-weight: 750;
          cursor: pointer;
        }

        @media (max-width: 650px) {
          .manage-reminders-main {
            padding: 20px 15px 44px;
          }

          .manage-reminders-header {
            gap: 12px;
            margin-bottom: 22px;
          }

          .manage-reminders-header h1 {
            font-size: 23px;
          }

          .manage-reminders-card {
            padding: 19px;
          }

          .manage-reminder-form {
            grid-template-columns: 1fr;
          }

          .manage-reminder-form .manage-reminder-name-field,
          .manage-reminder-form .manage-reminder-form-error,
          .manage-reminder-form .manage-reminder-submit {
            grid-column: auto;
          }

          .manage-reminder-item {
            align-items: flex-start;
            gap: 10px;
            padding: 13px;
          }

          .manage-reminder-delete {
            width: 40px;
            justify-content: center;
            padding: 0;
            font-size: 0;
          }

          .manage-reminder-delete svg {
            width: 17px;
            height: 17px;
          }
        }
      `}</style>

      <Navbar />

      <main className="manage-reminders-main">
        <header className="manage-reminders-header">
          <button
            className="manage-reminders-back"
            type="button"
            aria-label="Back to Home"
            title="Back to Home"
            onClick={() => navigate("/")}
          >
            <ArrowLeft size={21} />
          </button>
          <div>
            <h1>Manage Reminders</h1>
            <p>Your scheduled medicines</p>
          </div>
        </header>

        <div className="manage-reminders-sections">
          <section className="manage-reminders-card" aria-labelledby="your-reminders-title">
            <h2 id="your-reminders-title">Your Reminders</h2>
            {loadError ? (
              <>
                <p className="manage-reminders-error" role="alert">{loadError}</p>
                <button
                  className="manage-reminder-submit"
                  type="button"
                  onClick={() => window.location.reload()}
                >
                  Try Again
                </button>
              </>
            ) : loading ? (
              <p className="manage-reminders-loading" role="status">Loading your reminders…</p>
            ) : reminders.length === 0 ? (
              <p className="manage-reminders-empty">No reminders yet. Add your first medicine below.</p>
            ) : (
              <div className="manage-reminders-list">
                {reminders.map((reminder) => (
                  <article className="manage-reminder-item" key={reminder.id}>
                    <div>
                      <p className="manage-reminder-name">💊 {reminder.medicine_name}</p>
                      <div className="manage-reminder-meta">
                        <span><Clock3 size={15} /> Time: {String(reminder.time_hour).padStart(2, "0")}:{String(reminder.time_minute).padStart(2, "0")}</span>
                        <span>Repeat: {reminder.frequency}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="manage-reminder-delete"
                      aria-label={`Delete reminder for ${reminder.medicine_name}`}
                      disabled={deletingId === reminder.id}
                      onClick={() => void handleDeleteReminder(reminder.id)}
                    >
                      <Trash2 size={16} />
                      {deletingId === reminder.id ? "Deleting…" : "Delete"}
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="manage-reminders-card" aria-labelledby="add-reminder-title">
            <h2 id="add-reminder-title">Add New Reminder</h2>
            {actionError && <p className="manage-reminders-error" role="alert">{actionError}</p>}
            <form className="manage-reminder-form" onSubmit={(event) => void handleAddReminder(event)}>
              <div className="manage-reminder-name-field">
                <label className="manage-reminder-label" htmlFor="manage-medicine-name">Medicine Name</label>
                <input
                  id="manage-medicine-name"
                  className="manage-reminder-input"
                  value={medicineName}
                  onChange={(event) => setMedicineName(event.target.value)}
                  placeholder="Enter medicine name"
                  required
                />
              </div>
              <div>
                <label className="manage-reminder-label" htmlFor="manage-medicine-time">Reminder Time</label>
                <input
                  id="manage-medicine-time"
                  className="manage-reminder-input"
                  type="time"
                  value={time}
                  onChange={(event) => setTime(event.target.value)}
                  required
                />
              </div>
              <div>
                <label className="manage-reminder-label" htmlFor="manage-medicine-frequency">Repeat</label>
                <select
                  id="manage-medicine-frequency"
                  className="manage-reminder-input"
                  value={frequency}
                  onChange={(event) => setFrequency(event.target.value as Frequency)}
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="custom">Custom</option>
                </select>
              </div>
              <button className="manage-reminder-submit" type="submit" disabled={saving || loading}>
                <Plus size={17} /> {saving ? "Saving…" : "Add Reminder"}
              </button>
            </form>
            {saveSucceeded && (
              <p className="manage-reminders-success" role="status" aria-live="polite">
                <CheckCircle2 size={21} aria-hidden="true" />
                <span>Your medicine reminder has been saved successfully. You will receive a notification in the ABP Mobile App when it's time to take your medicine.</span>
              </p>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
