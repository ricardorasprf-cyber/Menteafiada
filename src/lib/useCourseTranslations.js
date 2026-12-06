"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

const empty = new Map();

export function useCourseTranslations(language, courseId) {
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!["en", "es", "fr"].includes(language)) return;
    let active = true;
    async function load() {
      const query = supabase.from("course_translations")
        .select("course_id,lesson_id,title,body").eq("locale", language).eq("published", true);
      const { data, error } = await (courseId ? query.eq("course_id", courseId) : query.is("lesson_id", null));
      if (active && !error) {
        const rows = new Map(data.map((row) => [row.lesson_id ?? row.course_id, row]));
        setResult({ language, courseId, rows });
      }
    }
    load().catch(() => {});
    return () => { active = false; };
  }, [language, courseId]);

  return result?.language === language && result.courseId === courseId ? result.rows : empty;
}
