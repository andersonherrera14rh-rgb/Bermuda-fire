import { useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  Feather,
  Play,
  Shield,
  ShoppingCart,
  Snowflake,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import {
  ACTIVE_SKILL_IDS,
  COSMETIC_ITEMS,
  EMOTE_DEFS,
  PASSIVE_SKILL_IDS,
  SKILLS_CATALOG,
} from '../game/constants';
import { hasUnlockedEmote } from '../game/evoWeapons';
import {
  CosmeticItemDef,
  CosmeticSlot,
  EmoteId,
  EntranceId,
  PlayerProfile,
  SkillId,
  SkillLoadout,
} from '../game/types';

export type InventorySectionId =
  | 'ropa'
  | 'coleccion'
  | 'emote'
  | 'entradas'
  | 'habilidad'
  | 'postura'
  | 'vehiculos'
  | 'perfil';

interface InventoryModalProps {
  profile: PlayerProfile;
  initialSection?: InventorySectionId;
  rotated90: boolean;
  onRotateCharacter: (dx: number, dy?: number) => void;
  onToggleEquipCosmetic: (item: CosmeticItemDef) => void;
  onToggleEquipEmote: (id: EmoteId) => void;
  onTriggerEmote: (id: EmoteId) => void;
  onCancelEmote: () => void;
  onPreviewEntrance?: (id: EntranceId) => void;
  onUpdateSkillLoadout: (next: SkillLoadout) => void;
  onOpenStoreClothes: () => void;
  onOpenStoreEntrances?: () => void;
  onOpenLuckRoyale: () => void;
  onOpenProfile?: () => void;
  onClose: () => void;
}

type RopaFilter = 'ALL' | 'shirt' | 'pants' | 'shoes' | 'mask';
type ColeccionFilter = 'ALL' | 'board' | 'parachute' | 'backpack' | 'wings';
type SkillFilter = 'ALL' | 'active' | 'passive';

const SIDEBAR_ITEMS: { id: InventorySectionId; label: string }[] = [
  { id: 'ropa', label: 'ROPA' },
  { id: 'coleccion', label: 'COLECCIÓN' },
  { id: 'emote', label: 'EMOTE' },
  { id: 'entradas', label: 'ENTRADAS' },
  { id: 'habilidad', label: 'ASPECTO DE HABILIDAD' },
  { id: 'postura', label: 'POSTURA' },
  { id: 'vehiculos', label: 'VEHÍCULOS' },
];

const CLOTHES_SLOTS: CosmeticSlot[] = ['shirt', 'pants', 'shoes', 'mask'];
const COLLECTION_SLOTS: CosmeticSlot[] = ['board', 'parachute', 'backpack', 'wings'];

export function InventoryModal({
  profile,
  initialSection = 'ropa',
  rotated90,
  onRotateCharacter,
  onToggleEquipCosmetic,
  onToggleEquipEmote,
  onTriggerEmote,
  onCancelEmote,
  onPreviewEntrance,
  onUpdateSkillLoadout,
  onOpenStoreClothes,
  onOpenStoreEntrances,
  onOpenLuckRoyale,
  onOpenProfile,
  onClose,
}: InventoryModalProps) {
  const [section, setSection] = useState<InventorySectionId>(initialSection);
  const [ropaFilter, setRopaFilter] = useState<RopaFilter>('ALL');
  const [coleccionFilter, setColeccionFilter] = useState<ColeccionFilter>('ALL');
  const [skillFilter, setSkillFilter] = useState<SkillFilter>('ALL');

  const changeSection = (next: InventorySectionId) => {
    if (next !== section) {
      onCancelEmote();
      setSection(next);
    }
  };

  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  const handlePointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.active) return;
    const rawDx = e.clientX - dragRef.current.lastX;
    const rawDy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    const dx = rotated90 ? rawDy : rawDx;
    const dy = rotated90 ? -rawDx : rawDy;
    onRotateCharacter(dx, dy);
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const hasAscensoEmote = Boolean(
    profile.luckObtainedIds?.includes('ascenso_emote') || profile.hasAngelWings
  );
  const equippedEmotes = profile.equippedEmotes ?? ['booyah', 'saludo'];

  const ownedCosmetics = COSMETIC_ITEMS.filter((c) => {
    if ((profile.ownedCosmeticIds ?? []).includes(c.id)) return true;
    if (c.id === 'wings_angelical' && profile.luckObtainedIds?.includes('ascenso_emote')) return true;
    if (c.id === 'wings_celestial' && profile.luckObtainedIds?.includes('alas_celestiales')) return true;
    return false;
  });

  const ownedClothes = ownedCosmetics.filter(
    (c) =>
      CLOTHES_SLOTS.includes(c.slot) && (ropaFilter === 'ALL' || c.slot === ropaFilter)
  );

  const ownedCollection = ownedCosmetics.filter(
    (c) =>
      COLLECTION_SLOTS.includes(c.slot) &&
      (coleccionFilter === 'ALL' || c.slot === coleccionFilter)
  );

  const ownedEntrances = ownedCosmetics.filter((c) => c.slot === 'entrance');

  const ownedEmoteIds = profile.ownedEmoteIds ?? ['booyah', 'saludo'];
  const ownedWeaponSkinIds = profile.ownedWeaponSkinIds ?? [];
  const unlockedEmotes = EMOTE_DEFS.filter((em) => {
    if (em.source === 'starter') return true;
    if (em.id === 'ascenso_angelical') return hasAscensoEmote;
    return hasUnlockedEmote(em.id, ownedEmoteIds, ownedWeaponSkinIds);
  });

  const currentSkills: SkillLoadout = profile.skillLoadout ?? {
    active: 'alok_sonido',
    passives: ['kelly_carrera', 'hayato_bushido', 'moco_ojo'],
  };

  const handleEquipSkillFromInventory = (skillId: SkillId) => {
    const def = SKILLS_CATALOG[skillId];
    if (def.type === 'active') {
      const nextActive = currentSkills.active === skillId ? null : skillId;
      onUpdateSkillLoadout({
        active: nextActive,
        passives: [...currentSkills.passives] as [SkillId | null, SkillId | null, SkillId | null],
      });
      return;
    }

    const nextPassives: [SkillId | null, SkillId | null, SkillId | null] = [
      ...currentSkills.passives,
    ] as [SkillId | null, SkillId | null, SkillId | null];
    const existingIdx = nextPassives.indexOf(skillId);
    if (existingIdx !== -1) {
      nextPassives[existingIdx] = null;
    } else {
      const emptyIdx = nextPassives.indexOf(null);
      if (emptyIdx !== -1) {
        nextPassives[emptyIdx] = skillId;
      } else {
        nextPassives[2] = skillId;
      }
    }
    onUpdateSkillLoadout({
      active: currentSkills.active,
      passives: nextPassives,
    });
  };

  const slotDisplayName = (slot: CosmeticSlot): string => {
    switch (slot) {
      case 'shirt':
        return 'Camisa';
      case 'pants':
        return 'Pantalón';
      case 'shoes':
        return 'Zapatos';
      case 'mask':
        return 'Máscara';
      case 'board':
        return 'Tabla';
      case 'parachute':
        return 'Paracaídas';
      case 'backpack':
        return 'Bolo / Mochila';
      case 'wings':
        return 'Alas';
      case 'entrance':
        return 'Entrada';
    }
  };

  const isEmptySection =
    section === 'postura' || section === 'vehiculos' || section === 'perfil';

  const allSkills: SkillId[] =
    skillFilter === 'active'
      ? ACTIVE_SKILL_IDS
      : skillFilter === 'passive'
        ? PASSIVE_SKILL_IDS
        : [...ACTIVE_SKILL_IDS, ...PASSIVE_SKILL_IDS];

  return (
    <div className="absolute inset-0 z-40 pointer-events-none flex select-none overflow-hidden">
      {/* Transparent 3D Character Rotation Zone */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="absolute inset-0 pointer-events-auto cursor-grab active:cursor-grabbing"
      />

      {/* LEFT SIDEBAR: Exact Vault Vertical Navigation matching Photo */}
      <aside className="relative z-20 pointer-events-auto w-[142px] sm:w-[174px] h-full bg-[#060811]/92 border-r border-white/10 flex flex-col justify-between shrink-0">
        {/* Top Back Bar */}
        <div className="px-3 pt-2.5 pb-1.5 flex items-center justify-between border-b border-white/8">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 text-xs font-display font-bold text-slate-200 hover:text-amber-300 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>INVENTARIO</span>
          </button>
        </div>

        {/* Navigation Links (ROPA / COLECCIÓN / EMOTE / ASPECTO DE HABILIDAD / POSTURA / VEHÍCULOS) */}
        <nav className="flex-1 flex flex-col justify-evenly py-1 overflow-y-auto">
          {SIDEBAR_ITEMS.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => changeSection(item.id)}
                className={`relative w-full text-left pl-4 pr-3 py-2 transition-colors ${
                  active
                    ? 'text-white bg-white/[0.04]'
                    : 'text-white/75 hover:text-white hover:bg-white/[0.02]'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-1.5 top-1/2 -translate-y-1/2 w-[3.5px] h-6 bg-white rounded-full"
                  />
                )}
                <span className="block font-display font-bold tracking-wide text-sm sm:text-[15px] leading-[1.12] uppercase">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Bottom PERFIL Banner (Yellow diagonal-striped accent matching photo) */}
        <button
          type="button"
          onClick={() => {
            if (onOpenProfile) {
              onOpenProfile();
            } else {
              changeSection('perfil');
            }
          }}
          className="relative w-full text-left pl-4 pr-3 py-2.5 overflow-hidden shrink-0 transition-brightness hover:brightness-110"
          style={{
            background:
              section === 'perfil'
                ? 'linear-gradient(135deg, #facc15 0%, #f59e0b 100%)'
                : 'linear-gradient(135deg, #f5b700 0%, #eab308 100%)',
          }}
        >
          {/* Diagonal hazard stripe top edge matching screenshot */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[6px] opacity-35"
            style={{
              backgroundImage:
                'repeating-linear-gradient(-45deg, #111827 0px, #111827 3px, transparent 3px, transparent 7px)',
            }}
          />
          {section === 'perfil' && (
            <span
              aria-hidden="true"
              className="absolute left-1.5 top-1/2 -translate-y-1/2 w-[3.5px] h-5 bg-[#1e1500] rounded-full"
            />
          )}
          <span className="relative font-display font-extrabold tracking-wide text-sm sm:text-[15px] text-[#3a2800] uppercase">
            PERFIL
          </span>
        </button>
      </aside>

      {/* CENTER-TOP CLOSE BUTTON (leaves center 3D character open & rotatable) */}
      <div className="relative z-10 flex-1 flex flex-col justify-between p-2.5 sm:p-4 pointer-events-none">
        <div className="flex items-start justify-end pointer-events-none">
          {isEmptySection && (
            <button
              type="button"
              onClick={onClose}
              className="pointer-events-auto w-8 h-8 rounded-sm bg-[#0b0f18]/85 hover:bg-[#192033] border border-white/15 flex items-center justify-center text-white transition-colors"
              aria-label="Cerrar inventario"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* RIGHT CONTENT PANEL (Hidden / Empty for POSTURA, VEHÍCULOS, PERFIL) */}
      {!isEmptySection && (
        <section className="relative z-20 pointer-events-auto w-[278px] sm:w-[356px] md:w-[400px] h-full bg-[#090d17]/94 border-l border-white/12 flex flex-col overflow-hidden shadow-2xl">
          {/* Panel Header */}
          <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-white/10 shrink-0">
            <div>
              <h2 className="font-display font-black tracking-wider text-sm sm:text-base text-amber-400 uppercase leading-none">
                {section === 'ropa'
                  ? 'ROPA'
                  : section === 'coleccion'
                    ? 'COLECCIÓN'
                    : section === 'emote'
                      ? 'EMOTES'
                      : section === 'entradas'
                        ? 'ENTRADAS'
                        : 'ASPECTO DE HABILIDAD'}
              </h2>
              <div className="text-[10px] font-mono-hud text-slate-400 mt-0.5">
                {section === 'ropa'
                  ? 'Camisas · Pantalones · Zapatos · Máscaras'
                  : section === 'coleccion'
                    ? 'Tablas · Paracaídas · Bolos y Alas'
                    : section === 'emote'
                      ? 'Equipa o prueba tus emotes en 3D'
                      : section === 'entradas'
                        ? 'Animaciones al unirte o elegir Dúo / Escuadra'
                        : 'Todas las habilidades (1 Activa + 3 Pasivas)'}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-sm bg-white/8 hover:bg-white/18 border border-white/12 flex items-center justify-center text-slate-200 transition-colors"
              aria-label="Cerrar inventario"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* ROPA */}
          {section === 'ropa' && (
            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="flex items-center gap-1 px-3 py-2 border-b border-white/8 overflow-x-auto shrink-0">
                {(
                  [
                    { id: 'ALL', label: 'Todo' },
                    { id: 'shirt', label: 'Camisas' },
                    { id: 'pants', label: 'Pantalones' },
                    { id: 'shoes', label: 'Zapatos' },
                    { id: 'mask', label: 'Máscaras' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setRopaFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-sm text-[11px] font-semibold whitespace-nowrap transition-colors ${
                      ropaFilter === tab.id
                        ? 'bg-amber-500 text-slate-950 font-bold'
                        : 'bg-white/8 text-slate-300 hover:bg-white/14'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {ownedClothes.length === 0 ? (
                  <div className="p-4 rounded-sm bg-white/5 border border-white/10 text-center space-y-2.5">
                    <p className="text-xs text-slate-300">
                      No tienes prendas en esta categoría todavía.
                    </p>
                    <button
                      type="button"
                      onClick={onOpenStoreClothes}
                      className="px-3 py-1.5 rounded-sm bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs inline-flex items-center gap-1.5"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      Ir a Tienda de Ropa
                    </button>
                  </div>
                ) : (
                  ownedClothes.map((item) => {
                    const equipped = profile.equippedCosmetics?.[item.slot] === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`p-2.5 rounded-sm border flex items-center justify-between gap-2 transition-colors ${
                          equipped
                            ? 'bg-amber-500/18 border-amber-400 text-white'
                            : 'bg-white/5 border-white/10 text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            style={{
                              backgroundColor: item.color,
                              borderColor: item.accentColor ?? '#ffffff',
                            }}
                            className="w-7 h-7 rounded-sm border-2 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-display font-bold text-xs truncate">
                              {item.name}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {slotDisplayName(item.slot)}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onToggleEquipCosmetic(item)}
                          className={`px-2.5 py-1 rounded-sm text-[11px] font-bold shrink-0 flex items-center gap-1 ${
                            equipped
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                          }`}
                        >
                          {equipped && <Check className="w-3 h-3" />}
                          {equipped ? 'Quitar' : 'Equipar'}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* COLECCIÓN (Tablas, Paracaídas, Bolos/Mochilas y Alas) */}
          {section === 'coleccion' && (
            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="flex items-center gap-1 px-3 py-2 border-b border-white/8 overflow-x-auto shrink-0">
                {(
                  [
                    { id: 'ALL', label: 'Todo' },
                    { id: 'board', label: 'Tablas' },
                    { id: 'parachute', label: 'Paracaídas' },
                    { id: 'backpack', label: 'Bolos' },
                    { id: 'wings', label: 'Alas' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setColeccionFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-sm text-[11px] font-semibold whitespace-nowrap transition-colors ${
                      coleccionFilter === tab.id
                        ? 'bg-amber-500 text-slate-950 font-bold'
                        : 'bg-white/8 text-slate-300 hover:bg-white/14'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {ownedCollection.length === 0 ? (
                  <div className="p-4 rounded-sm bg-white/5 border border-white/10 text-center space-y-2.5">
                    <p className="text-xs text-slate-300">
                      {coleccionFilter === 'wings'
                        ? 'Gana Alas exclusivas en Luck Royale.'
                        : 'Consigue más tablas, paracaídas y bolos en Tienda.'}
                    </p>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={onOpenStoreClothes}
                        className="px-3 py-1.5 rounded-sm bg-amber-500 text-slate-950 font-bold text-xs"
                      >
                        Tienda
                      </button>
                      <button
                        type="button"
                        onClick={onOpenLuckRoyale}
                        className="px-3 py-1.5 rounded-sm bg-purple-600 text-white font-bold text-xs"
                      >
                        Luck Royale
                      </button>
                    </div>
                  </div>
                ) : (
                  ownedCollection.map((item) => {
                    const equipped = profile.equippedCosmetics?.[item.slot] === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`p-2.5 rounded-sm border flex items-center justify-between gap-2 transition-colors ${
                          equipped
                            ? 'bg-amber-500/18 border-amber-400 text-white'
                            : 'bg-white/5 border-white/10 text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            style={{
                              backgroundColor: item.color,
                              borderColor: item.accentColor ?? '#ffffff',
                            }}
                            className="w-7 h-7 rounded-sm border-2 shrink-0 flex items-center justify-center text-white"
                          >
                            {item.slot === 'wings' && <Feather className="w-3.5 h-3.5 text-slate-950" />}
                          </span>
                          <div className="min-w-0">
                            <div className="font-display font-bold text-xs truncate">
                              {item.name}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {slotDisplayName(item.slot)}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onToggleEquipCosmetic(item)}
                          className={`px-2.5 py-1 rounded-sm text-[11px] font-bold shrink-0 flex items-center gap-1 ${
                            equipped
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                          }`}
                        >
                          {equipped && <Check className="w-3 h-3" />}
                          {equipped ? 'Quitar' : 'Equipar'}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* EMOTE */}
          {section === 'emote' && (
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {unlockedEmotes.map((em) => {
                const isEq = equippedEmotes.includes(em.id);
                return (
                  <div
                    key={em.id}
                    className={`p-2.5 rounded-sm border flex items-center justify-between gap-2 transition-colors ${
                      isEq
                        ? 'bg-amber-500/18 border-amber-400 text-white'
                        : 'bg-white/5 border-white/10 text-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-display font-bold text-xs sm:text-sm truncate">
                        {em.name}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {em.subtitle}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onTriggerEmote(em.id)}
                        className="px-2.5 py-1 rounded-sm text-[11px] font-bold bg-amber-500 hover:bg-amber-400 text-slate-950"
                      >
                        Probar
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleEquipEmote(em.id)}
                        className={`px-2.5 py-1 rounded-sm text-[11px] font-bold flex items-center gap-1 ${
                          isEq
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                        }`}
                      >
                        {isEq && <Check className="w-3 h-3" />}
                        {isEq ? 'Quitar' : 'Equipar'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ENTRADAS */}
          {section === 'entradas' && (
            <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
              {ownedEntrances.length === 0 ? (
                <div className="p-4 rounded-sm bg-white/5 border border-white/10 text-center space-y-2.5">
                  <div className="w-10 h-10 mx-auto rounded-sm bg-sky-500/15 border border-sky-400/40 flex items-center justify-center text-sky-300">
                    <Snowflake className="w-5 h-5" />
                  </div>
                  <p className="text-xs text-slate-300">
                    Aún no tienes animaciones de entrada. Consigue o prueba{' '}
                    <span className="text-sky-300 font-semibold">Deslizamiento Glacial</span> en la
                    Tienda.
                  </p>
                  <button
                    type="button"
                    onClick={onOpenStoreEntrances ?? onOpenStoreClothes}
                    className="px-3.5 py-1.5 rounded-sm bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
                  >
                    Ver en Tienda
                  </button>
                </div>
              ) : (
                ownedEntrances.map((item) => {
                  const equipped = profile.equippedCosmetics?.entrance === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`p-3 rounded-sm border space-y-2 transition-colors ${
                        equipped
                          ? 'bg-sky-500/18 border-sky-400 text-white'
                          : 'bg-white/5 border-white/10 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-9 h-9 rounded-sm border border-sky-300/70 bg-gradient-to-br from-sky-900 via-sky-500 to-sky-100 shrink-0 flex items-center justify-center text-white">
                          <Snowflake className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <div className="font-display font-bold text-sm truncate">{item.name}</div>
                          <div className="text-[10px] font-mono-hud text-amber-300">
                            Legendario · Dúo / Escuadra
                          </div>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-snug">{item.description}</p>
                      <div className="flex items-center gap-1.5">
                        {onPreviewEntrance && (
                          <button
                            type="button"
                            onClick={() => onPreviewEntrance(item.id as EntranceId)}
                            className="flex-1 py-1.5 px-2.5 rounded-sm text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center gap-1"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            Probar
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onToggleEquipCosmetic(item)}
                          className={`flex-1 py-1.5 px-2.5 rounded-sm text-xs font-bold flex items-center justify-center gap-1 ${
                            equipped
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                          }`}
                        >
                          {equipped && <Check className="w-3.5 h-3.5" />}
                          {equipped ? 'Equipado' : 'Equipar'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* ASPECTO DE HABILIDAD (Todas las habilidades) */}
          {section === 'habilidad' && (
            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="flex items-center gap-1 px-3 py-2 border-b border-white/8 overflow-x-auto shrink-0">
                {(
                  [
                    { id: 'ALL', label: 'Todas (11)' },
                    { id: 'active', label: 'Activas' },
                    { id: 'passive', label: 'Pasivas' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSkillFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-sm text-[11px] font-semibold whitespace-nowrap transition-colors ${
                      skillFilter === tab.id
                        ? 'bg-amber-500 text-slate-950 font-bold'
                        : 'bg-white/8 text-slate-300 hover:bg-white/14'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {allSkills.map((sid) => {
                  const s = SKILLS_CATALOG[sid];
                  const isActiveEquipped = currentSkills.active === sid;
                  const passiveIdx = currentSkills.passives.indexOf(sid);
                  const isPassiveEquipped = passiveIdx !== -1;
                  const isEquipped = isActiveEquipped || isPassiveEquipped;

                  return (
                    <div
                      key={sid}
                      className={`p-2.5 rounded-sm border space-y-1.5 transition-colors ${
                        isEquipped
                          ? 'bg-emerald-500/14 border-emerald-400 text-white'
                          : 'bg-white/5 border-white/10 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            style={{ backgroundColor: s.color }}
                            className="w-7 h-7 rounded-sm flex items-center justify-center text-[10px] font-black text-slate-950 shrink-0"
                          >
                            {s.characterName.slice(0, 2).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="font-display font-bold text-xs truncate">
                              {s.name}
                            </div>
                            <div className="text-[10px] font-mono-hud text-slate-400 flex items-center gap-1">
                              {s.type === 'active' ? (
                                <Zap className="w-2.5 h-2.5 text-cyan-300 shrink-0" />
                              ) : (
                                <Shield className="w-2.5 h-2.5 text-amber-300 shrink-0" />
                              )}
                              <span>
                                {s.characterName} ·{' '}
                                {s.type === 'active' ? `Activa (${s.cooldownSec}s)` : 'Pasiva'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleEquipSkillFromInventory(sid)}
                          className={`px-2.5 py-1 rounded-sm text-[11px] font-bold shrink-0 flex items-center gap-1 ${
                            isEquipped
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          }`}
                        >
                          {isEquipped ? (
                            <>
                              <Sparkles className="w-3 h-3" />
                              <span>
                                {isActiveEquipped ? 'Activa' : `Pasiva ${passiveIdx + 1}`}
                              </span>
                            </>
                          ) : (
                            <span>Equipar</span>
                          )}
                        </button>
                      </div>

                      <p className="text-[10px] text-slate-300 leading-snug">
                        {s.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
