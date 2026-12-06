"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";

export async function writeCourseStudio(body) {
  try {
    const response = await fetch("/api/courses/studio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) return { error: { message: `HTTP ${response.status}` } };
    return await response.json();
  } catch {
    return { error: { message: "Falha de conexão." } };
  }
}

export default function CourseTranslationEditor({ course, lessons }) {
  const { t } = useLanguage();
  const [locale, setLocale] = useState("en");
  const [target, setTarget] = useState("");
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/courses/studio?courseId=${encodeURIComponent(course.id)}`, {
      cache: "no-store", signal: controller.signal,
    }).then((response) => {
      if (!response.ok) throw new Error();
      return response.json();
    }).then(({ translations }) => setRows(translations)).catch((error) => {
      if (error.name !== "AbortError") setFailed(true);
    });
    return () => controller.abort();
  }, [course.id]);

  const lesson = lessons.find((item) => item.id === target);
  const lessonId = lesson?.id ?? null;
  const sameTranslation = (row) => row.locale === locale && row.lesson_id === lessonId;
  const draft = rows?.find((row) => sameTranslation(row) && !row.published);
  const published = rows?.find((row) => sameTranslation(row) && row.published);

  return (
    <section className="space-y-3 rounded-2xl border border-inherit p-4">
      <h3 className="text-sm font-bold">{t("courses_translate_title")}</h3>
      <div className="flex flex-wrap gap-3">
        <label className="grid gap-1 text-xs">
          {t("courses_translate_language")}
          <select className="rounded border p-2" value={locale} onChange={(event) => setLocale(event.target.value)}>
            <option value="en" lang="en">English</option>
            <option value="es" lang="es">Español</option>
            <option value="fr" lang="fr">Français</option>
          </select>
        </label>
        <label className="grid gap-1 text-xs">
          {t("courses_translate_target")}
          <select className="rounded border p-2" value={lessonId ?? ""} onChange={(event) => setTarget(event.target.value)}>
            <option value="">{course.title}</option>
            {lessons.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
        </label>
      </div>
      {failed && <p role="alert">{t("courses_translate_error")}</p>}
      {!failed && rows === null && <p role="status">{t("courses_translate_loading")}</p>}
      {rows !== null && (
        <TranslationForm
          key={`${locale}:${lessonId ?? ""}`}
          original={lesson ?? course}
          draft={draft ?? published}
          published={published}
          onSave={async (input) => {
            const result = await writeCourseStudio({
              courseId: course.id, lessonId, action: "translation", input: { ...input, locale },
            });
            if (result.error) throw new Error();
            setRows((current) => [
              ...current.filter((row) => !(sameTranslation(row) && (!row.published || input.publish))),
              ...result.translations,
            ]);
          }}
        />
      )}
    </section>
  );
}

function TranslationForm({ original, draft, published, onSave }) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [failed, setFailed] = useState(false);

  return (
    <form className="space-y-3 text-xs" onSubmit={async (event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const publish = event.nativeEvent.submitter?.value === "publish";
      setBusy(true);
      setFeedback("");
      try {
        await onSave({ title: data.get("title"), body: data.get("body"), publish });
        setFailed(false);
        setFeedback(publish ? "courses_translate_published" : "courses_translate_draft_saved");
      } catch {
        setFailed(true);
        setFeedback("courses_translate_error");
      } finally {
        setBusy(false);
      }
    }}>
      <div className="space-y-1">
        <p className="font-bold">{t("courses_translate_original")}</p>
        <p>{original.title}</p>
        <p>{original.summary ?? original.description}</p>
      </div>
      <label className="grid gap-1">
        {t("courses_translate_text_title")}
        <input className="rounded border p-2" name="title" required maxLength={200} defaultValue={draft?.title} />
      </label>
      <label className="grid gap-1">
        {t("courses_translate_body")}
        <textarea className="rounded border p-2" name="body" maxLength={10000} defaultValue={draft?.body} />
      </label>
      <div className="flex flex-wrap gap-2">
        <button className="rounded border px-3 py-2" type="submit" value="draft" disabled={busy}>{t("courses_translate_save")}</button>
        <button className="rounded bg-indigo-600 px-3 py-2 text-white" type="submit" value="publish" disabled={busy}>{t("courses_translate_publish")}</button>
      </div>
      {published && <p>{t("courses_translate_live")}</p>}
      {feedback && <p role={failed ? "alert" : "status"}>{t(feedback)}</p>}
    </form>
  );
}
