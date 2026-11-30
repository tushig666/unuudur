import React, { useState } from 'react';
import { AlertTriangle, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useNewsStore } from '../context/NewsStoreContext';
import { PoliticalLean, SourcePublication } from '../types';
import { getLeanDisplay, getLeanPositionAndLabel } from '../utils/format';

export const AdminSources: React.FC = () => {
  const { adminSources, saveSource, deleteSource } = useNewsStore();
  const [editing, setEditing] = useState<SourcePublication | null>(null);
  const [isNewSource, setIsNewSource] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const startNew = () => {
    setIsNewSource(true);
    setEditing({
      id: `src-${Date.now()}`,
      name: '',
      shortCode: 'ЭХ',
      country: 'Монгол',
      countryDetail: 'Монгол Улс · Улаанбаатар',
      description: '',
      ownershipDemo: 'Бие даасан редакци',
      factualityDemoScore: 85,
      lean: 'center',
      leanPosition: 0,
      leanLabel: 'Төв (Жишээ)',
      articleCount: 0,
      categories: ['mongolia'],
      website: 'https://example.mn',
      status: 'active',
      foundedYear: '2026',
      methodologyNote: 'Редакцийн үнэлгээний жишээ үзүүлэлт.',
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name.trim() || saving) return;
    setSaving(true);
    const { leanPosition, leanLabel } = getLeanPositionAndLabel(editing.lean);
    const ok = await saveSource(
      { ...editing, leanPosition, leanLabel },
      isNewSource
    );
    setSaving(false);
    if (ok) setEditing(null);
  };

  if (editing) {
    return (
      <div className="bg-[#111111] border border-[#242424] rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-[#242424] pb-4">
          <h2 className="text-base font-bold text-[#FFFFFF]">
            {isNewSource ? 'Шинэ эх сурвалж нэмэх' : 'Эх сурвалжийн мэдээлэл засах'}
          </h2>
          <button
            type="button"
            onClick={() => setEditing(null)}
            className="p-1 text-[#A0A0A0] hover:text-[#FFFFFF]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#A0A0A0] mb-1.5">Нэр *</label>
            <input
              type="text"
              required
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-[#0A0A0A] border border-[#242424] rounded-lg text-[#FFFFFF]"
            />
          </div>

          <div>
            <label className="block text-xs text-[#A0A0A0] mb-1.5">Товч код (2-4 тэмдэгт)</label>
            <input
              type="text"
              maxLength={4}
              value={editing.shortCode}
              onChange={(e) => setEditing({ ...editing, shortCode: e.target.value.toUpperCase() })}
              className="w-full px-3.5 py-2 text-sm bg-[#0A0A0A] border border-[#242424] rounded-lg text-[#FFFFFF]"
            />
          </div>

          <div>
            <label className="block text-xs text-[#A0A0A0] mb-1.5">Бүс нутаг</label>
            <select
              value={editing.country}
              onChange={(e) =>
                setEditing({ ...editing, country: e.target.value as 'Монгол' | 'Олон улс' })
              }
              className="w-full px-3.5 py-2 text-sm bg-[#0A0A0A] border border-[#242424] rounded-lg text-[#FFFFFF]"
            >
              <option value="Монгол">Монгол</option>
              <option value="Олон улс">Олон улс</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-[#A0A0A0] mb-1.5">
              Жишээ найдвартай байдлын оноо (0–100)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              value={editing.factualityDemoScore}
              onChange={(e) =>
                setEditing({
                  ...editing,
                  factualityDemoScore: Math.min(100, Math.max(0, Number(e.target.value))),
                })
              }
              className="w-full px-3.5 py-2 text-sm bg-[#0A0A0A] border border-[#242424] rounded-lg text-[#FFFFFF]"
            />
          </div>

          <div>
            <label className="block text-xs text-[#A0A0A0] mb-1.5">
              Редакцийн чиг хандлага (Жишээ загвар)
            </label>
            <select
              value={editing.lean}
              onChange={(e) => {
                const lean = e.target.value as PoliticalLean;
                const { leanPosition, leanLabel } = getLeanPositionAndLabel(lean);
                setEditing({ ...editing, lean, leanPosition, leanLabel });
              }}
              className="w-full px-3.5 py-2 text-sm bg-[#0A0A0A] border border-[#242424] rounded-lg text-[#FFFFFF]"
            >
              <option value="left">Зүүн (Жишээ)</option>
              <option value="center-left">Төв-Зүүн (Жишээ)</option>
              <option value="center">Төв (Жишээ)</option>
              <option value="center-right">Төв-Баруун (Жишээ)</option>
              <option value="right">Баруун (Жишээ)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-[#A0A0A0] mb-1.5">Төлөв</label>
            <select
              value={editing.status}
              onChange={(e) =>
                setEditing({ ...editing, status: e.target.value as 'active' | 'inactive' })
              }
              className="w-full px-3.5 py-2 text-sm bg-[#0A0A0A] border border-[#242424] rounded-lg text-[#FFFFFF]"
            >
              <option value="active">Идэвхтэй</option>
              <option value="inactive">Идэвхгүй</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs text-[#A0A0A0] mb-1.5">Вэбсайт URL</label>
            <input
              type="url"
              value={editing.website}
              onChange={(e) => setEditing({ ...editing, website: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-[#0A0A0A] border border-[#242424] rounded-lg text-[#FFFFFF]"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs text-[#A0A0A0] mb-1.5">Тайлбар</label>
            <textarea
              rows={3}
              value={editing.description}
              onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              className="w-full px-3.5 py-2 text-sm bg-[#0A0A0A] border border-[#242424] rounded-lg text-[#FFFFFF]"
            />
          </div>

          <div className="md:col-span-2 flex justify-end gap-3 pt-2 border-t border-[#242424]">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-4 py-2 text-xs text-[#A0A0A0] hover:text-[#FFFFFF]"
            >
              Цуцлах
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-xs font-semibold bg-[#2878FF] hover:bg-[#4690FF] disabled:opacity-60 text-white rounded-lg"
            >
              {saving ? 'Хадгалж...' : 'Хадгалах'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {confirmDeleteId && (
        <div
          className="fixed inset-0 z-50 bg-[#000000]/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-sm w-full bg-[#111111] border border-[#242424] rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-[#EF4444]">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="text-sm font-bold text-[#FFFFFF]">Эх сурвалж устгах уу?</h3>
            </div>
            <p className="text-xs text-[#A0A0A0] leading-relaxed">
              Сонгосон эх сурвалжийг серверээс бүрмөсөн устгахдаа итгэлтэй байна уу?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-3.5 py-2 text-xs bg-[#0A0A0A] border border-[#242424] text-[#A0A0A0] rounded-lg"
              >
                Болих
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = confirmDeleteId;
                  setConfirmDeleteId(null);
                  void deleteSource(id);
                }}
                className="px-4 py-2 text-xs font-semibold bg-[#EF4444] text-white rounded-lg"
              >
                Тийм, устгах
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <p className="text-xs text-[#A0A0A0]">
          Хэвлэл мэдээллийн эх сурвалжуудын лавлах ба редакцийн харьцуулалтын үзүүлэлт.
        </p>
        <button
          type="button"
          onClick={startNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#2878FF] hover:bg-[#4690FF] text-white rounded-lg"
        >
          <Plus className="w-4 h-4" />
          Эх сурвалж нэмэх
        </button>
      </div>

      <div className="bg-[#111111] border border-[#242424] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0A0A0A] border-b border-[#242424] text-[#A0A0A0]">
              <tr>
                <th className="py-3 px-4 font-semibold">Эх сурвалж</th>
                <th className="py-3 px-4 font-semibold">Улс</th>
                <th className="py-3 px-4 font-semibold">Жишээ оноо</th>
                <th className="py-3 px-4 font-semibold">Өнцөг</th>
                <th className="py-3 px-4 font-semibold">Төлөв</th>
                <th className="py-3 px-4 font-semibold text-right">Үйлдэл</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242424]">
              {adminSources.map((src) => (
                <tr key={src.id} className="hover:bg-[#161616]/60">
                  <td className="py-3 px-4 font-semibold text-[#FFFFFF]">{src.name}</td>
                  <td className="py-3 px-4 text-[#A0A0A0]">{src.country}</td>
                  <td className="py-3 px-4 font-mono tabular-nums text-[#2878FF]">
                    {src.factualityDemoScore} / 100
                  </td>
                  <td className="py-3 px-4 text-[#A0A0A0]">{getLeanDisplay(src.lean)}</td>
                  <td className="py-3 px-4 text-[#FFFFFF]">
                    {src.status === 'active' ? 'Идэвхтэй' : 'Түр хаасан'}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setIsNewSource(false);
                          setEditing(src);
                        }}
                        className="p-1.5 rounded bg-[#0A0A0A] border border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF]"
                        aria-label="Засах"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(src.id)}
                        className="p-1.5 rounded bg-[#0A0A0A] border border-[#242424] text-[#A0A0A0] hover:text-[#EF4444]"
                        aria-label="Устгах"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
