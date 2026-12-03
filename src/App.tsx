/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  AudioWaveform,
  BookOpen,
  Film,
  FolderOpen,
  LayoutDashboard,
  LayoutTemplate,
  Library,
  Megaphone,
  Menu,
  Mic2,
  Palette,
  Radio,
  Settings,
  SlidersHorizontal,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import type {
  ActivityEntry,
  AudioProject,
  DraftPresetPayload,
  GeminiStatusResponse,
  NavSection,
  StudioSettings,
  StudioTemplate,
  ToastMessage,
  VoiceCharacter,
} from './types';
import { DEFAULT_SETTINGS, STUDIO_THEMES } from './lib/constants';
import {
  addActivity,
  deleteProject,
  deleteVoiceCharacter,
  getFavoriteVoices,
  getStudioSettings,
  listActivities,
  listProjects,
  listVoiceCharacters,
  saveProject,
  saveStudioSettings,
  saveVoiceCharacter,
  setFavoriteVoices,
} from './lib/db';
import { fetchGeminiStatus, generateTts } from './lib/api';
import { DashboardView } from './components/DashboardView';
import { TextToSpeechView } from './components/TextToSpeechView';
import { VoiceLibraryView } from './components/VoiceLibraryView';
import { MultiSpeakerView } from './components/MultiSpeakerView';
import { PodcastStudioView } from './components/PodcastStudioView';
import { AudiobookView } from './components/AudiobookView';
import { AdsStudioView } from './components/AdsStudioView';
import { VoiceDesignerView } from './components/VoiceDesignerView';
import { VideoVoiceOverView } from './components/VideoVoiceOverView';
import { AudioEditorView } from './components/AudioEditorView';
import { AudioLibraryView } from './components/AudioLibraryView';
import { TemplatesView } from './components/TemplatesView';
import { SettingsView } from './components/SettingsView';
import { ToastContainer } from './components/ToastContainer';
import { AudioPlayerBar } from './components/AudioPlayerBar';

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'tts', label: 'Text to Speech', icon: Mic2 },
  { id: 'multispeaker', label: 'Multi Speaker', icon: Users },
  { id: 'podcast', label: 'Podcast Studio', icon: Radio },
  { id: 'audiobook', label: 'Audiobook', icon: BookOpen },
  { id: 'ads', label: 'Advertisement Studio', icon: Megaphone },
  { id: 'voice-designer', label: 'Voice Character Designer', icon: Wand2 },
  { id: 'video-vo', label: 'Video Voice Over', icon: Film },
  { id: 'audio-editor', label: 'Audio Editor', icon: SlidersHorizontal },
  { id: 'library', label: 'Audio Library', icon: FolderOpen },
  { id: 'voice-library', label: 'Voice Library', icon: Library },
  { id: 'templates', label: 'Template', icon: LayoutTemplate },
  { id: 'settings', label: 'Pengaturan', icon: Settings },
];

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [settings, setSettings] = useState<StudioSettings>(DEFAULT_SETTINGS);
  const [projects, setProjects] = useState<AudioProject[]>([]);
  const [voiceCharacters, setVoiceCharacters] = useState<VoiceCharacter[]>([]);
  const [favoriteVoiceIds, setFavoriteVoiceIds] = useState<string[]>([]);
  const [activities, setActivities] = useState<ActivityEntry[]>([]);
  const [geminiStatus, setGeminiStatus] = useState<GeminiStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [bootLoading, setBootLoading] = useState(true);

  const [presetPayload, setPresetPayload] = useState<DraftPresetPayload | null>(null);
  const [editingTtsProject, setEditingTtsProject] = useState<AudioProject | null>(null);
  const [editorProject, setEditorProject] = useState<AudioProject | null>(null);
  const [quickPlayerProject, setQuickPlayerProject] = useState<AudioProject | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const loadLocalData = useCallback(async () => {
    const [storedSettings, storedProjects, storedChars, storedFavVoices, storedActivities] =
      await Promise.all([
        getStudioSettings(),
        listProjects(),
        listVoiceCharacters(),
        getFavoriteVoices(),
        listActivities(),
      ]);

    setSettings(storedSettings);
    setProjects(storedProjects);
    setVoiceCharacters(storedChars);
    setFavoriteVoiceIds(storedFavVoices);
    setActivities(storedActivities);
  }, []);

  const refreshGeminiStatus = useCallback(
    async (force = false) => {
      setStatusLoading(true);
      try {
        const res = await fetchGeminiStatus(force);
        setGeminiStatus(res);
      } catch (err) {
        notify(
          'warning',
          'Pemeriksaan status Gemini API gagal',
          err instanceof Error ? err.message : undefined
        );
      } finally {
        setStatusLoading(false);
      }
    },
    [notify]
  );

  useEffect(() => {
    Promise.all([loadLocalData(), refreshGeminiStatus(false)]).finally(() => setBootLoading(false));
  }, [loadLocalData, refreshGeminiStatus]);

  const [themeMenuOpen, setThemeMenuOpen] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const themeOption = STUDIO_THEMES.find((t) => t.id === settings.theme) || STUDIO_THEMES[0];
    root.setAttribute('data-theme', themeOption.id);
    if (themeOption.isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  const handleUpdateSettings = async (next: StudioSettings) => {
    setSettings(next);
    await saveStudioSettings(next);
  };

  const handleSaveProject = async (project: AudioProject) => {
    await saveProject(project);
    await addActivity({
      action: 'Proyek Disimpan',
      detail: `${project.title} (${project.voiceName} · ${project.model})`,
      category: project.category,
    });
    await loadLocalData();
  };

  const handleToggleProjectFavorite = async (projectId: string) => {
    const target = projects.find((p) => p.id === projectId);
    if (!target) return;
    const updated = { ...target, isFavorite: !target.isFavorite, updatedAt: Date.now() };
    await saveProject(updated);
    await loadLocalData();
    notify('info', updated.isFavorite ? 'Ditambahkan ke favorit' : 'Dihapus dari favorit');
  };

  const handleRenameProject = async (id: string, newTitle: string) => {
    const target = projects.find((p) => p.id === id);
    if (!target) return;
    await saveProject({ ...target, title: newTitle, updatedAt: Date.now() });
    await loadLocalData();
    notify('success', 'Nama proyek diperbarui');
  };

  const handleDuplicateProject = async (project: AudioProject) => {
    const now = Date.now();
    const copy: AudioProject = {
      ...project,
      id: `dup-${now}-${Math.random().toString(36).slice(2, 6)}`,
      title: `${project.title} (Salinan)`,
      isFavorite: false,
      createdAt: now,
      updatedAt: now,
    };
    await saveProject(copy);
    await addActivity({
      action: 'Proyek Diduplikasi',
      detail: copy.title,
      category: copy.category,
    });
    await loadLocalData();
    notify('success', 'Proyek berhasil diduplikasi');
  };

  const handleDeleteProject = async (id: string) => {
    await deleteProject(id);
    if (quickPlayerProject?.id === id) setQuickPlayerProject(null);
    await addActivity({
      action: 'Proyek Dihapus',
      detail: `ID proyek ${id}`,
      category: 'system',
    });
    await loadLocalData();
    notify('info', 'Proyek dihapus permanen');
  };

  const handleRegenerateProject = async (project: AudioProject) => {
    try {
      const res = await generateTts({
        text: project.script,
        model: project.model.includes('tts') ? project.model : 'gemini-3.8-flash-tts',
        voiceName: project.settings?.voiceName || project.voiceName || 'Kore',
        language: project.settings?.language || 'Bahasa Indonesia',
        style: project.settings?.style || project.style || 'Natural',
        emotion: project.settings?.emotion || 'Tenang',
        speed: project.settings?.speed,
        intonation: project.settings?.intonation,
        pitch: project.settings?.pitch,
        pauseSetting: project.settings?.pauseSetting,
        pronunciationNote: project.settings?.pronunciationNote,
        voiceCharacterPrompt: project.settings?.voiceCharacterPrompt,
      });

      const updated: AudioProject = {
        ...project,
        audioBase64: res.audioBase64,
        durationSec: res.durationSec,
        status: 'Selesai',
        updatedAt: Date.now(),
      };
      await saveProject(updated);
      await addActivity({
        action: 'Audio Di-regenerate',
        detail: updated.title,
        category: updated.category,
      });
      await loadLocalData();
      setQuickPlayerProject(updated);
      notify(
        'success',
        'Audio berhasil di-regenerate',
        res.fallbackUsed ? `Dialihkan otomatis ke model ${res.model}.` : undefined
      );
    } catch (err) {
      notify('error', 'Gagal me-regenerate audio', err instanceof Error ? err.message : undefined);
    }
  };

  const handleToggleFavoriteVoice = async (voiceId: string) => {
    const next = favoriteVoiceIds.includes(voiceId)
      ? favoriteVoiceIds.filter((id) => id !== voiceId)
      : [...favoriteVoiceIds, voiceId];
    setFavoriteVoiceIds(next);
    await setFavoriteVoices(next);
  };

  const handleSaveCharacter = async (char: VoiceCharacter) => {
    await saveVoiceCharacter(char);
    await addActivity({
      action: 'Karakter Suara Disimpan',
      detail: `${char.name} (Basis ${char.baseVoiceId})`,
      category: 'voice-designer',
    });
    await loadLocalData();
  };

  const handleDeleteCharacter = async (id: string) => {
    await deleteVoiceCharacter(id);
    await loadLocalData();
    notify('info', 'Karakter suara dihapus');
  };

  const handleOpenProject = (project: AudioProject) => {
    if (project.category === 'audio-editor') {
      setEditorProject(project);
      setActiveSection('audio-editor');
      return;
    }
    setEditingTtsProject(project);
    setActiveSection('tts');
  };

  const handleOpenInEditor = (project: AudioProject) => {
    setEditorProject(project);
    setActiveSection('audio-editor');
  };

  const handleApplyTemplate = (
    targetSection: StudioTemplate['targetSection'],
    payload: DraftPresetPayload
  ) => {
    setEditingTtsProject(null);
    setPresetPayload(payload);
    setActiveSection(targetSection);
    notify('info', `Template "${payload.title}" diterapkan`);
  };

  const activeNavItem = NAV_ITEMS.find((n) => n.id === activeSection) || NAV_ITEMS[0];
  const voices = geminiStatus?.voices || [];
  const models = geminiStatus?.availableTtsModels || [];

  return (
    <div className="min-h-screen flex studio-canvas bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-slate-800 studio-sidebar bg-white dark:bg-[#0D1322] z-30">
        {/* Brand Logo */}
        <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-sky-600 flex items-center justify-center text-white shrink-0">
            <AudioWaveform className="w-4 h-4" />
          </div>
          <span className="font-display font-bold text-sm tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            SUARA AI STUDIO
          </span>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-sky-600/10 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400 font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Studio Indicator */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          <div className="font-medium text-slate-700 dark:text-slate-300">
            {geminiStatus?.connected ? 'Gemini TTS Terhubung' : 'Memeriksa Koneksi...'}
          </div>
          <div className="mt-0.5 truncate font-mono text-[11px]">
            {settings.defaultModel}
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] studio-sidebar bg-white dark:bg-[#0D1322] h-full flex flex-col border-r border-slate-200 dark:border-slate-800 z-10">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-sky-600 flex items-center justify-center text-white">
                  <AudioWaveform className="w-4 h-4" />
                </div>
                <span className="font-display font-bold text-sm text-slate-900 dark:text-white">
                  SUARA AI STUDIO
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-500"
                aria-label="Tutup menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSection(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium ${
                      active
                        ? 'bg-sky-600/10 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400 font-semibold'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar Contract */}
        <header className="sticky top-0 z-20 h-14 sm:h-16 px-3 sm:px-8 border-b border-slate-200 dark:border-slate-800 studio-canvas bg-white/90 dark:bg-[#090D16]/90 backdrop-blur-md flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
              aria-label="Buka navigasi"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 truncate">
              <span className="font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                SUARA AI STUDIO
              </span>
              <span aria-hidden="true" className="hidden sm:inline">/</span>
              <span className="hidden sm:inline text-slate-700 dark:text-slate-200 truncate">
                {activeNavItem.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="relative">
              <button
                type="button"
                onClick={() => setThemeMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                title="Pilih salah satu dari 4 Tema Studio"
              >
                <Palette className="w-4 h-4" />
                <span className="hidden sm:inline">Tema</span>
              </button>

              {themeMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setThemeMenuOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 mt-1.5 w-56 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg p-1.5 z-40">
                    {STUDIO_THEMES.map((t) => {
                      const active = settings.theme === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            handleUpdateSettings({ ...settings, theme: t.id });
                            setThemeMenuOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs transition-colors ${
                            active
                              ? 'bg-sky-600/10 text-sky-600 dark:text-sky-400 font-semibold'
                              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span
                            className="w-4 h-4 rounded-md border border-slate-400/40 shrink-0"
                            style={{
                              background: `linear-gradient(135deg, ${t.swatchBg} 50%, ${t.swatchAccent} 50%)`,
                            }}
                          />
                          <div className="min-w-0">
                            <div className="truncate">{t.label}</div>
                            <div className="text-[10px] text-slate-400 truncate">{t.subtitle}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setActiveSection('tts')}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <Mic2 className="w-3.5 h-3.5" />
              <span>Generate Audio</span>
            </button>
          </div>
        </header>

        {/* Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-[1440px] w-full mx-auto">
          {bootLoading ? (
            <div className="space-y-4">
              <div className="h-20 rounded-xl bg-slate-200/70 dark:bg-slate-800/50 animate-pulse" />
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-28 rounded-xl bg-slate-200/70 dark:bg-slate-800/50 animate-pulse" />
                ))}
              </div>
            </div>
          ) : (
            <>
              {activeSection === 'dashboard' && (
                <DashboardView
                  projects={projects}
                  activities={activities}
                  geminiStatus={geminiStatus}
                  statusLoading={statusLoading}
                  onRefreshStatus={() => refreshGeminiStatus(true)}
                  onNavigate={setActiveSection}
                  onOpenProject={handleOpenProject}
                  onToggleFavorite={handleToggleProjectFavorite}
                  onQuickPlayProject={(p) => setQuickPlayerProject(p)}
                />
              )}

              {activeSection === 'tts' && (
                <TextToSpeechView
                  voices={voices}
                  models={models}
                  customCharacters={voiceCharacters}
                  defaultSettings={settings}
                  presetPayload={presetPayload}
                  editingProject={editingTtsProject}
                  onSaveProject={handleSaveProject}
                  onOpenInEditor={handleOpenInEditor}
                  onNavigateVoiceLibrary={() => setActiveSection('voice-library')}
                  onNotify={notify}
                />
              )}

              {activeSection === 'voice-library' && (
                <VoiceLibraryView
                  voices={voices}
                  customCharacters={voiceCharacters}
                  favoriteVoiceIds={favoriteVoiceIds}
                  onToggleFavoriteVoice={handleToggleFavoriteVoice}
                  onUseVoiceInStudio={(voiceId, character) => {
                    setPresetPayload({
                      voiceName: voiceId,
                      voiceCharacterId: character ? character.id : '',
                      model: character ? 'gemini-3.8-flash-tts' : settings.defaultModel,
                    });
                    setActiveSection('tts');
                  }}
                  onNotify={notify}
                />
              )}

              {activeSection === 'multispeaker' && (
                <MultiSpeakerView
                  voices={voices}
                  customCharacters={voiceCharacters}
                  onSaveProject={handleSaveProject}
                  onOpenInEditor={handleOpenInEditor}
                  onNotify={notify}
                />
              )}

              {activeSection === 'podcast' && (
                <PodcastStudioView
                  voices={voices}
                  onSaveProject={handleSaveProject}
                  onOpenInEditor={handleOpenInEditor}
                  onNotify={notify}
                />
              )}

              {activeSection === 'audiobook' && (
                <AudiobookView
                  voices={voices}
                  onSaveProject={handleSaveProject}
                  onOpenInEditor={handleOpenInEditor}
                  onNotify={notify}
                />
              )}

              {activeSection === 'ads' && (
                <AdsStudioView
                  voices={voices}
                  onSaveProject={handleSaveProject}
                  onOpenInEditor={handleOpenInEditor}
                  onNotify={notify}
                />
              )}

              {activeSection === 'voice-designer' && (
                <VoiceDesignerView
                  voices={voices}
                  characters={voiceCharacters}
                  onSaveCharacter={handleSaveCharacter}
                  onDeleteCharacter={handleDeleteCharacter}
                  onUseCharacterInTts={(char) => {
                    setPresetPayload({
                      voiceName: char.baseVoiceId,
                      voiceCharacterId: char.id,
                      model: 'gemini-3.8-flash-tts',
                      script: char.sampleText,
                    });
                    setActiveSection('tts');
                  }}
                  onNotify={notify}
                />
              )}

              {activeSection === 'video-vo' && (
                <VideoVoiceOverView
                  voices={voices}
                  onSaveProject={handleSaveProject}
                  onOpenInEditor={handleOpenInEditor}
                  onNotify={notify}
                />
              )}

              {activeSection === 'audio-editor' && (
                <AudioEditorView
                  projects={projects}
                  initialProject={editorProject}
                  onSaveProject={handleSaveProject}
                  onNotify={notify}
                />
              )}

              {activeSection === 'library' && (
                <AudioLibraryView
                  projects={projects}
                  onPlayProject={(p) => setQuickPlayerProject(p)}
                  onOpenProject={handleOpenProject}
                  onOpenInEditor={handleOpenInEditor}
                  onToggleFavorite={handleToggleProjectFavorite}
                  onRenameProject={handleRenameProject}
                  onDuplicateProject={handleDuplicateProject}
                  onDeleteProject={handleDeleteProject}
                  onRegenerateProject={handleRegenerateProject}
                />
              )}

              {activeSection === 'templates' && (
                <TemplatesView voices={voices} onApplyTemplate={handleApplyTemplate} />
              )}

              {activeSection === 'settings' && (
                <SettingsView
                  settings={settings}
                  models={models}
                  voices={voices}
                  onUpdateSettings={handleUpdateSettings}
                  onDataChanged={loadLocalData}
                  onNotify={notify}
                />
              )}
            </>
          )}

          {/* Quick Project Audio Drawer */}
          {quickPlayerProject && quickPlayerProject.audioBase64 && (
            <div className="mt-8 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Pemutar Cepat Audio Library</span>
                <button
                  type="button"
                  onClick={() => setQuickPlayerProject(null)}
                  className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  Tutup Pemutar
                </button>
              </div>
              <AudioPlayerBar
                title={quickPlayerProject.title}
                audioBase64={quickPlayerProject.audioBase64}
                script={quickPlayerProject.script}
                subtitle={`${quickPlayerProject.voiceName} · ${quickPlayerProject.model}`}
                onOpenInEditor={() => handleOpenInEditor(quickPlayerProject)}
              />
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation (<= 15% height) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 h-14 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0D1322]/95 backdrop-blur-md grid grid-cols-5 z-30">
        {[
          { id: 'dashboard' as NavSection, label: 'Beranda', icon: LayoutDashboard },
          { id: 'tts' as NavSection, label: 'TTS', icon: Mic2 },
          { id: 'multispeaker' as NavSection, label: 'Dialog', icon: Users },
          { id: 'library' as NavSection, label: 'Library', icon: FolderOpen },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                active ? 'text-sky-600 dark:text-sky-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-slate-500 dark:text-slate-400"
        >
          <Menu className="w-4 h-4" />
          <span>Menu</span>
        </button>
      </nav>

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
