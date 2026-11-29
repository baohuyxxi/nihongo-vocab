
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";

import {
  getVocabByLesson,
  getVocabByTopic,
  getVocabByUnit,
  bulkSaveVocab,
  bulkCreateVocab,
} from "../../services/vocab.service";

import VocabTable from "../../components/vocab-table/VocabTable";
import { BookOpen, ChevronLeft, ChevronRight, Save } from "lucide-react";
import { TOPICS } from "../../constants/topics";
import { N3_TOPICS } from "../../constants/n3Units";
import "./VocabularyTable.css";

export default function VocabularyTable() {
  const [searchParams, setSearchParams] = useSearchParams();

  const lesson = Number(searchParams.get("lesson")) || 1;
  const topic = searchParams.get("topic") || "";
  const unit = Number(searchParams.get("unit")) || 0;

  const [rows, setRows] = useState([]);
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  const currentUnit = N3_TOPICS.find(
    (item) => item.unit === unit,
  );

  /* =========================
     LOAD DATA
  ========================= */

  const fetchVocabs = useCallback(() => {
    if (unit) {
      return getVocabByUnit(unit);
    }

    if (topic) {
      return getVocabByTopic(topic);
    }

    return getVocabByLesson(lesson);
  }, [lesson, topic, unit]);

  const loadData = async () => {
    const res = await fetchVocabs();

    setRows(res.data || []);
    setDirty(false);
  };

  useEffect(() => {
    let cancelled = false;

    const fetchData = async () => {
      setLoading(true);
      setError("");
      setSaved(false);

      try {
        const res = await fetchVocabs();

        if (cancelled) return;

        setRows(res.data || []);
        setDirty(false);
      } catch (err) {
        if (cancelled) return;

        console.error("Load vocab error:", err);

        setRows([]);
        setError(
          err.message || "Không thể tải từ vựng",
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchData();

    return () => {
      cancelled = true;
    };
  }, [fetchVocabs]);

  /* =========================
     HANDLERS
  ========================= */

  const handleChange = useCallback((index, key, value) => {
    setRows((prev) =>
      prev.map((r, i) =>
        i === index
          ? { ...r, [key]: value, _dirty: true }
          : r,
      ),
    );

    setDirty(true);
    setSaved(false);
  }, []);

  const handleAddRow = () => {
    setRows((prev) => [
      ...prev,
      {
        lesson: unit || topic ? undefined : lesson,
        topic: unit ? undefined : topic || undefined,

        ...(unit && {
          level: "N3",
          unit,
          n3Type: "main",
        }),

        hiragana: "",
        katakana: "",
        phoneticVi: "",
        kanji: "",
        hanViet: "",
        meaning: "",

        _new: true,
        _dirty: true,
      },
    ]);

    setDirty(true);
    setSaved(false);
  };

  const handleSave = async () => {
    if (!dirty || saving || loading) return;

    setSaving(true);
    setError("");
    setSaved(false);

    try {
      const edited = rows.filter(
        (r) => r._dirty && !r._new,
      );

      const created = rows.filter(
        (r) => r._new,
      );

      if (edited.length) {
        await bulkSaveVocab(edited);
      }

      if (created.length) {
        await bulkCreateVocab(created);
      }

      await loadData();
      setSaved(true);
    } catch (err) {
      console.error("Save vocab error:", err);

      setError(
        err.message || "Lưu từ vựng thất bại",
      );
    } finally {
      setSaving(false);
    }
  };

  /* =========================
     NAVIGATION
  ========================= */

  const changeFilter = (params) => {
    if (saving || new URLSearchParams(params).toString() === searchParams.toString()) return;
    if (dirty && !window.confirm("Bạn có thay đổi chưa lưu. Bạn muốn chuyển bộ lọc và bỏ các thay đổi này?")) return;
    setSearchParams(params);
  };

  const changeLesson = (value) => {
    const next = Math.min(50, Math.max(1, value));

    changeFilter({
      lesson: String(next),
    });
  };

  const changeTopic = (value) => {
    changeFilter(
      value
        ? { topic: value }
        : { lesson: String(lesson) },
    );
  };

  const changeUnit = (value) => {
    const next = Number(value);

    changeFilter(
      next
        ? { unit: String(next) }
        : { lesson: String(lesson) },
    );
  };

  /* =========================
     UI
  ========================= */

  return (
    <div className="vocab-table-page">
      <h1 className="vocab-page-title">
        <BookOpen size={21} aria-hidden="true" />
        Bảng từ vựng
      </h1>

      {/* CONTROL */}
      <div className="vocab-toolbar">

        {/* LESSON PREVIOUS */}
        <button
          type="button"
          onClick={() => changeLesson(lesson - 1)}
          disabled={saving || !!topic || !!unit || lesson <= 1}
          aria-label="Bài trước"
          className="vocab-control vocab-icon-control"
        >
          <ChevronLeft size={18} />
        </button>

        {/* LESSON SELECT */}
        <select
          value={topic || unit ? "" : lesson}
          onChange={(e) =>
            changeLesson(Number(e.target.value))
          }
          className="vocab-control vocab-filter"
          aria-label="Bài học Minna"
          disabled={saving}
        >
          <option value="" disabled>
            -- Chọn bài --
          </option>

          {Array.from(
            { length: 50 },
            (_, i) => i + 1,
          ).map((l) => (
            <option key={l} value={l}>
              Bài {l}
            </option>
          ))}
        </select>

        {/* LESSON NEXT */}
        <button
          type="button"
          onClick={() => changeLesson(lesson + 1)}
          disabled={saving || !!topic || !!unit || lesson >= 50}
          aria-label="Bài sau"
          className="vocab-control vocab-icon-control"
        >
          <ChevronRight size={18} />
        </button>

        {/* MINNA TOPIC */}
        <select
          value={topic}
          onChange={(e) =>
            changeTopic(e.target.value)
          }
          className="vocab-control vocab-filter"
          aria-label="Topic"
          disabled={saving}
        >
          <option value="">
            -- Topic --
          </option>

          {TOPICS.map((t) => (
            <option key={t.key} value={t.key}>
              {t.label}
            </option>
          ))}
        </select>

        {/* N3 UNIT */}
        <select
          value={unit}
          onChange={(e) =>
            changeUnit(e.target.value)
          }
          className="vocab-control vocab-filter"
          aria-label="N3 Unit"
          disabled={saving}
        >
          <option value={0}>
            -- N3 Unit --
          </option>

          {N3_TOPICS.map((item) => (
            <option
              key={item.unit}
              value={item.unit}
            >
              Unit {item.unit} - {item.label}
            </option>
          ))}
        </select>

        {/* SAVE */}
        <button
          type="button"
          onClick={handleSave}
          disabled={!dirty || saving || loading}
          className="vocab-control vocab-save"
          aria-busy={saving}
        >
          <Save size={16} aria-hidden="true" />
          {saving ? "Đang lưu..." : "Lưu"}
        </button>
      </div>

      {/* ERROR */}
      {error && (
        <div role="alert" className="vocab-message vocab-error">
          {error}
        </div>
      )}
      {saved && <p role="status" className="vocab-message vocab-success">Đã lưu từ vựng.</p>}

      {/* N3 UNIT INFO */}
      {!!unit && currentUnit && (
        <div className="vocab-unit">
          <span className="font-semibold">
            Unit {currentUnit.unit}
          </span>

          {" — "}
          {currentUnit.label}

          {currentUnit.meaning && (
            <>
              {" — "}
              {currentUnit.meaning}
            </>
          )}
        </div>
      )}

      {/* TABLE */}
      {loading ? (
        <div role="status" className="vocab-message vocab-unit">
          Đang tải từ vựng...
        </div>
      ) : (
        <VocabTable
          rows={rows}
          onChange={handleChange}
          onAddRow={handleAddRow}
        />
      )}
    </div>
  );
}
