/**
 * Settings → Pets. Uses the app's own primitives (Switch, SegmentedControl, Button, Modal) and
 * design tokens so the page matches the other settings sections.
 */
import { useEffect, useRef, useState } from 'react'
import { Button, Modal, SegmentedControl, Switch } from '@deepseek-ai/dsh-client-ui-primitives'
import { api, type PetRecord } from './api.ts'
import { strings } from './i18n.ts'
import { PetSprite } from './sprite.tsx'
import { actions, get, refresh, run, set, useStore } from './store.ts'

function Row({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <div className="dsh-pets-row">
      <div className="dsh-pets-row-text">
        <div className="dsh-pets-row-title">{title}</div>
        {description && <div className="dsh-pets-row-desc">{description}</div>}
      </div>
      {children !== undefined && <div className="dsh-pets-row-control">{children}</div>}
    </div>
  )
}

function PetCard({ pet, selected, onSelect }: { pet: PetRecord; selected: boolean; onSelect: () => void }) {
  const t = strings()
  const [hover, setHover] = useState(false)
  const [dialog, setDialog] = useState<'rename' | 'remove'>()
  const source = { builtin: t.builtin, created: t.created, imported: t.imported, linked: t.linked }[pet.source]
  return (
    <div className={`dsh-pets-card${selected ? ' selected' : ''}`}
      onMouseEnter={() => { setHover(true) }} onMouseLeave={() => { setHover(false) }}>
      <button type="button" className="dsh-pets-card-main" onClick={onSelect} aria-pressed={selected} title={pet.description}>
        <div className="dsh-pets-card-stage"><PetSprite pet={pet} animation={hover ? 'waving' : 'idle'} height={84} /></div>
        <div className="dsh-pets-card-name">{pet.displayName}</div>
        <div className="dsh-pets-card-meta">{source}</div>
      </button>
      {pet.removable && (
        <div className="dsh-pets-card-actions">
          <button type="button" title={t.rename} aria-label={t.rename} onClick={() => { setDialog('rename') }}>
            <svg viewBox="0 0 24 24" width="13" height="13"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>
          </button>
          <button type="button" title={t.remove} aria-label={t.remove} onClick={() => { setDialog('remove') }}>
            <svg viewBox="0 0 24 24" width="13" height="13"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </div>
      )}
      {dialog === 'rename' && <RenameDialog pet={pet} onClose={() => { setDialog(undefined) }} />}
      {dialog === 'remove' && <RemoveDialog pet={pet} onClose={() => { setDialog(undefined) }} />}
    </div>
  )
}

/** Rename an imported or created pet (window.prompt is not available in the app). */
function RenameDialog({ pet, onClose }: { pet: PetRecord; onClose: () => void }) {
  const t = strings()
  const [name, setName] = useState(pet.displayName)
  const save = () => {
    const value = name.trim()
    if (!value) return
    onClose()
    if (value !== pet.displayName) void run(() => api.rename(pet.key, value))
  }
  return (
    <Modal open title={t.renameTitle(pet.displayName)} closeLabel={t.cancel} onClose={onClose}
      footer={(
        <>
          <span className="dsh-pets-flex" />
          <Button variant="outline" onClick={onClose}>{t.cancel}</Button>
          <Button variant="primary" disabled={!name.trim()} onClick={save}>{t.save}</Button>
        </>
      )}>
      <input className="dsh-pets-field" value={name} placeholder={t.renamePrompt} aria-label={t.renamePrompt} maxLength={60} data-modal-autofocus
        onChange={(e) => { setName(e.target.value) }}
        onKeyDown={(e) => { if (e.key === 'Enter') save() }} />
    </Modal>
  )
}

/** Removing a pet asks first: a created pet takes its working files with it, for good. */
function RemoveDialog({ pet, onClose }: { pet: PetRecord; onClose: () => void }) {
  const t = strings()
  return (
    <Modal open title={t.removeTitle(pet.displayName)} description={pet.source === 'created' ? t.removeCreated : t.removeImported}
      closeLabel={t.cancel} onClose={onClose}
      footer={(
        <>
          <span className="dsh-pets-flex" />
          <Button variant="outline" onClick={onClose} data-modal-autofocus>{t.cancel}</Button>
          <Button variant="primary" onClick={() => { onClose(); void run(() => api.remove(pet.key)) }}>{t.remove}</Button>
        </>
      )} />
  )
}

/** Import dialog: one field for pet gallery / GitHub / file links or local paths, plus a file picker. */
function ImportDialog({ onClose }: { onClose: () => void }) {
  const t = strings()
  const [source, setSource] = useState('')
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState<string>()
  const file = useRef<HTMLInputElement>(null)

  const finish = async (task: () => Promise<{ pets: PetRecord[]; skipped?: string[] }>) => {
    setPending(true)
    setMessage(undefined)
    try {
      const result = await task()
      if (result.pets.length === 0) {
        await refresh()
        setMessage(result.skipped?.length ? t.importAlready : t.importNothing)
        return
      }
      await api.settings({ petKey: result.pets[0]!.key })
      await refresh()
      onClose()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error))
    } finally {
      setPending(false)
    }
  }
  const submit = () => { if (source.trim() && !pending) void finish(() => api.importSource(source.trim())) }

  return (
    <Modal open title={t.importTitle} description={t.importHint} closeLabel={t.cancel} onClose={onClose}
      footer={(
        <>
          <Button variant="outline" disabled={pending} onClick={() => file.current?.click()}>{t.chooseFile}</Button>
          <span className="dsh-pets-flex" />
          <Button variant="outline" disabled={pending} onClick={onClose}>{t.cancel}</Button>
          <Button variant="primary" disabled={pending || !source.trim()} onClick={submit}>{pending ? t.importing : t.import}</Button>
        </>
      )}>
      <input className="dsh-pets-field" value={source} placeholder={t.importPlaceholder} data-modal-autofocus disabled={pending}
        onChange={(e) => { setSource(e.target.value) }}
        onKeyDown={(e) => { if (e.key === 'Enter') submit() }} />
      {message && <div className="dsh-pets-message error" role="alert">{message}</div>}
      <input ref={file} type="file" hidden accept=".zip,.png,.webp,application/zip,image/png,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) void finish(() => api.importFile(f))
        }} />
    </Modal>
  )
}

/** Settings → Pets page. */
export function PetsSection({ close }: { close?: () => void }) {
  const t = strings()
  const state = useStore(s => s.state)
  const error = useStore(s => s.error)
  const busy = useStore(s => s.busy)
  const [importing, setImporting] = useState(false)

  // Always show the current library: refresh on open and whenever the window regains focus.
  useEffect(() => {
    void refresh()
    const onFocus = () => { void refresh() }
    globalThis.addEventListener('focus', onFocus)
    return () => { globalThis.removeEventListener('focus', onFocus) }
  }, [])

  if (state === undefined) {
    return <div className="dsh-pets">{error && <div className="dsh-pets-message error">{error}</div>}</div>
  }
  const { settings, pets } = state
  const update = (patch: Partial<typeof settings>) => run(() => api.settings(patch))

  return (
    <div className="dsh-pets">
      <Row title={t.show} description={t.showHint}>
        <Switch checked={settings.visible} label={t.show} onChange={(visible: boolean) => { void update({ visible }) }} />
      </Row>
      {state.miniSupported && (
        <Row title={t.display}>
          <SegmentedControl id="dsh-pets-display" value={settings.display} label={t.display}
            options={[{ value: 'global', label: t.displayGlobal }, { value: 'app', label: t.displayApp }]}
            onChange={(display: 'global' | 'app') => { void update({ display }) }} />
        </Row>
      )}
      {state.miniSupported && (
        <Row title={t.shortcut} description={t.shortcutHint}>
          <Switch checked={settings.shortcut} label={t.shortcut} onChange={(shortcut: boolean) => { void update({ shortcut }) }} />
        </Row>
      )}
      <Row title={t.size}>
        <div className="dsh-pets-size">
          {settings.scale !== 1 && <Button variant="outline" size="sm" onClick={() => { void update({ scale: 1 }) }}>{t.reset}</Button>}
          <input type="range" min={50} max={200} step={5} value={Math.round(settings.scale * 100)} aria-label={t.size}
            onChange={(e) => { set({ state: { ...state, settings: { ...settings, scale: Number(e.target.value) / 100 } } }) }}
            onPointerUp={() => { void update({ scale: get().state?.settings.scale ?? 1 }) }}
            onKeyUp={() => { void update({ scale: get().state?.settings.scale ?? 1 }) }} />
          <span className="dsh-pets-value">{Math.round(settings.scale * 100)}%</span>
        </div>
      </Row>

      <div className="dsh-pets-row dsh-pets-library-head">
        <div className="dsh-pets-row-text">
          <div className="dsh-pets-row-title">{t.choose}</div>
          <div className="dsh-pets-row-desc">{t.libraryHint}</div>
        </div>
        <div className="dsh-pets-row-control">
          <Button variant="outline" size="sm" disabled={busy} onClick={() => { setImporting(true) }}>{t.import}</Button>
          {state.canCreate && (
            <Button variant="primary" size="sm" disabled={busy}
              onClick={() => { void run(async () => { await actions.createPet(); close?.() }) }}>{t.create}</Button>
          )}
        </div>
      </div>
      {error && <div className="dsh-pets-message error" role="alert">{error}</div>}

      <div className="dsh-pets-grid">
        <div className={`dsh-pets-card${settings.petKey === 'mini' ? ' selected' : ''}`}>
          <button type="button" className="dsh-pets-card-main" aria-pressed={settings.petKey === 'mini'}
            onClick={() => { void update({ petKey: 'mini' }) }} title={t.miniHint}>
            <div className="dsh-pets-card-stage dsh-pets-mini-glyph" aria-hidden="true">
              <svg viewBox="0 0 64 28" width="64" height="28"><rect x="1" y="1" width="62" height="26" rx="13" fill="none" stroke="currentColor" strokeWidth="1.5" /><g fill="none" stroke="currentColor" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round"><path transform="translate(14.5 7.4) scale(0.55)" d="M21 3 3 10.4l7.2 3.1M21 3l-7.4 18-3.4-7.5M21 3 10.2 13.5" /><path transform="translate(35.5 7.4) scale(0.55)" d="M5 7h14M5 12h14M5 17h14" /></g></svg>
            </div>
            <div className="dsh-pets-card-name">{t.mini}</div>
            <div className="dsh-pets-card-meta">{t.miniMeta}</div>
          </button>
        </div>
        {pets.map(pet => (
          <PetCard key={pet.key} pet={pet} selected={settings.petKey === pet.key}
            onSelect={() => { void update({ petKey: pet.key }) }} />
        ))}
      </div>
      {importing && <ImportDialog onClose={() => { setImporting(false) }} />}
    </div>
  )
}
