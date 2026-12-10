import { useState, type FormEvent } from 'react';
import { ArrowLeft, Info, Plus, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { money } from '../../shared/lib/api';
import { useTradeAction } from '../../shared/hooks/useTradeAction';
import { Notice } from '../../shared/components/Notice';
import { budgetTotal, type ExpansionSession } from './business-expansion-data';

export function BusinessExpansionPlanForm({ token }: ExpansionSession) {
  const navigate = useNavigate();
  const action = useTradeAction(token);
  const [lines, setLines] = useState([{ id: 'first', label: '', amount: '' }]);
  const [validation, setValidation] = useState('');
  const total = budgetTotal(lines.map((line) => ({ amount: Number(line.amount) || 0 })));
  const busy = Boolean(action.pending);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const current = Number(form.get('current'));
    const target = Number(form.get('target'));
    setValidation('');
    if (target <= current) {
      setValidation('Target kapasitas harus lebih besar dari kapasitas saat ini.');
      return;
    }
    if (!Number.isSafeInteger(total) || total < 1 || total > 1_000_000_000_000) {
      setValidation('Total anggaran harus antara Rp 1 dan Rp 1 triliun.');
      return;
    }
    const text = (name: string) => String(form.get(name) || '').trim();
    if (
      await action.send(
        '/expansion/plans',
        {
          title: text('title'),
          objective: text('objective'),
          public_summary: text('summary'),
          funding_need: total,
          budget: lines.map((line) => ({ label: line.label.trim(), amount: Number(line.amount) })),
          current_capacity: current,
          target_capacity: target,
          capacity_unit: text('unit'),
          assumptions: text('assumptions'),
          risks: text('risks'),
        },
        'Draf rencana tersimpan.',
      )
    )
      navigate('/app/ekspansi?saved=1');
  }
  return (
    <>
      <Link
        to="/app/ekspansi"
        className="business-expansion-back"
      >
        <ArrowLeft size={18} />
        Kembali ke rencana
      </Link>
      <form
        className="business-expansion-panel business-expansion-form"
        onSubmit={save}
        aria-busy={busy}
      >
        {action.feedback}
        {validation && <Notice error>{validation}</Notice>}
        <fieldset disabled={busy}>
          <section>
            <h2>Informasi rencana</h2>
            <label>
              Judul rencana
              <input
                name="title"
                required
                minLength={3}
                maxLength={120}
                placeholder="Contoh: Penambahan etalase dan kapasitas toko"
              />
            </label>
            <label>
              Deskripsi dan tujuan rencana
              <textarea
                name="objective"
                required
                minLength={3}
                maxLength={800}
                rows={3}
                placeholder="Jelaskan tujuan dan ruang lingkup pengembangan usaha…"
              />
            </label>
          </section>
          <section className="business-expansion-public-summary">
            <header>
              <Info
                size={18}
                aria-hidden="true"
              />
              <div>
                <h2>Ringkasan publik</h2>
                <p>Informasi singkat yang ditampilkan saat rencana diterbitkan.</p>
              </div>
            </header>
            <label>
              <span className="sr-only">Ringkasan untuk calon investor</span>
              <textarea
                name="summary"
                required
                minLength={3}
                maxLength={500}
                rows={3}
                placeholder="Tulis ringkasan untuk calon investor…"
              />
            </label>
          </section>
          <section>
            <h2>Anggaran simulasi</h2>
            <p>Rincian ini menentukan total kebutuhan modal rencana.</p>
            <div className="business-expansion-budget-lines">
              {lines.map((line, index) => (
                <div
                  className="business-expansion-budget-line"
                  key={line.id}
                >
                  <label>
                    Penggunaan dana
                    <input
                      required
                      minLength={2}
                      maxLength={90}
                      value={line.label}
                      onChange={(event) =>
                        setLines((previous) =>
                          previous.map((item) =>
                            item.id === line.id ? { ...item, label: event.target.value } : item,
                          ),
                        )
                      }
                      placeholder="Contoh: Etalase pendingin"
                    />
                  </label>
                  <label>
                    Biaya (Rp)
                    <input
                      type="number"
                      min={1}
                      max={1_000_000_000_000}
                      step={1}
                      required
                      value={line.amount}
                      onChange={(event) =>
                        setLines((previous) =>
                          previous.map((item) =>
                            item.id === line.id ? { ...item, amount: event.target.value } : item,
                          ),
                        )
                      }
                    />
                  </label>
                  <button
                    type="button"
                    className="business-expansion-icon-button"
                    aria-label={`Hapus rincian anggaran ${index + 1}`}
                    disabled={lines.length === 1}
                    onClick={() => setLines(lines.filter((item) => item.id !== line.id))}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              ))}
            </div>
            <div className="business-expansion-budget-footer">
              <button
                type="button"
                className="button outline"
                disabled={lines.length >= 20}
                onClick={() =>
                  setLines([...lines, { id: crypto.randomUUID(), label: '', amount: '' }])
                }
              >
                <Plus size={16} />
                Tambah rincian
              </button>
              <span>
                Kebutuhan modal <strong>{money.format(total)}</strong>
              </span>
            </div>
          </section>
          <section>
            <h2>Target kapasitas</h2>
            <div className="business-expansion-columns">
              <label>
                Kapasitas saat ini
                <input
                  name="current"
                  type="number"
                  min={0}
                  max={999999999}
                  step={1}
                  required
                />
              </label>
              <label>
                Target kapasitas
                <input
                  name="target"
                  type="number"
                  min={1}
                  max={1000000000}
                  step={1}
                  required
                />
              </label>
            </div>
            <label>
              Satuan dan periode
              <input
                name="unit"
                required
                maxLength={40}
                placeholder="Contoh: kotak per minggu"
              />
            </label>
          </section>
          <section>
            <h2>Asumsi dan risiko</h2>
            <label>
              Asumsi proyeksi
              <textarea
                name="assumptions"
                required
                minLength={3}
                maxLength={800}
                rows={2}
                placeholder="Dasar perkiraan pertumbuhan usaha…"
              />
            </label>
            <label>
              Risiko dan mitigasi
              <textarea
                name="risks"
                required
                minLength={3}
                maxLength={800}
                rows={2}
                placeholder="Risiko yang perlu diantisipasi dan langkah penanganannya…"
              />
            </label>
          </section>
        </fieldset>
        <footer>
          <Link
            className="button outline"
            to="/app/ekspansi"
            aria-disabled={busy}
            onClick={(event) => {
              if (busy) event.preventDefault();
            }}
          >
            Batal
          </Link>
          <button
            className="button primary"
            type="submit"
            disabled={busy}
          >
            {busy ? 'Menyimpan…' : 'Simpan Rencana'}
          </button>
        </footer>
      </form>
    </>
  );
}
