import React, { useMemo, useState } from 'react';
import {
  ElementType,
  HeroMutation,
  HeroTemplate,
  PetSpecies,
  PixelSpriteRecipe,
  Rarity,
  RoleType,
  WeaponStyle,
} from '../types/game';

const HERO_MUTATION_CLASS: Record<HeroMutation, string> = {
  none: '',
  flame: 'hero-mutation-flame',
  void: 'hero-mutation-void',
  golden: 'hero-mutation-golden',
  rainbow: 'hero-mutation-rainbow',
  saiyan: 'hero-mutation-saiyan',
};

interface HeroPixelSpriteProps {
  recipe: PixelSpriteRecipe;
  heroId?: string;
  size?: number;
  flip?: boolean;
  awakened?: boolean;
  casting?: boolean;
  angry?: boolean;
  punching?: boolean;
  mutation?: HeroMutation;
  className?: string;
}

const OUTLINE = '#090D16';

function hexDarken(hex: string, ratio = 0.25): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#1E293B';
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - ratio)));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - ratio)));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - ratio)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function hexLighten(hex: string, ratio = 0.22): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#E2E8F0';
  const r = Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) + (255 - parseInt(clean.slice(0, 2), 16)) * ratio));
  const g = Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) + (255 - parseInt(clean.slice(2, 4), 16)) * ratio));
  const b = Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) + (255 - parseInt(clean.slice(4, 6), 16)) * ratio));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

function hashHeroId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const ELEMENT_BUST_PALETTE: Record<
  ElementType,
  { bgTop: string; bgMid: string; bgBot: string; accent: string; spark: string }
> = {
  Fire: { bgTop: '#450A0A', bgMid: '#991B1B', bgBot: '#1A0707', accent: '#F97316', spark: '#FEF08A' },
  Water: { bgTop: '#082F49', bgMid: '#1D4ED8', bgBot: '#091229', accent: '#38BDF8', spark: '#E0F2FE' },
  Nature: { bgTop: '#052E16', bgMid: '#15803D', bgBot: '#06160F', accent: '#34D399', spark: '#D1FAE5' },
  Light: { bgTop: '#422006', bgMid: '#A16207', bgBot: '#1A1105', accent: '#FACC15', spark: '#FEF9C3' },
  Dark: { bgTop: '#2E1065', bgMid: '#4C1D95', bgBot: '#0B0617', accent: '#C084FC', spark: '#F5D0FE' },
};

const PIXEL_BUST_CACHE = new Map<string, string>();

/**
 * Builds a deterministic, cached 32x32 16-bit pixel-art anime bust portrait image (`data:image/svg+xml`)
 * so every single hero renders instantaneously with zero repeated SVG string building.
 */
export function buildPixelBustDataUrl(hero: HeroTemplate): string {
  const cached = PIXEL_BUST_CACHE.get(hero.id);
  if (cached) return cached;

  const {
    skin,
    hairStyle,
    hairColor,
    outfitPrimary,
    outfitSecondary,
    eyeColor,
    weapon,
    auraColor,
    capeColor,
  } = hero.sprite;

  const pal = ELEMENT_BUST_PALETTE[hero.element];
  const skinShade = hexDarken(skin, 0.16);
  const hairShade = hexDarken(hairColor, 0.28);
  const hairHi = hexLighten(hairColor, 0.32);
  const outfitShade = hexDarken(outfitPrimary, 0.28);
  const accent = auraColor || pal.accent;
  const seed = hashHeroId(hero.id);
  const scarOrMark = seed % 5 === 0;
  const asymmetricBangs = seed % 2 === 0;

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" shape-rendering="crispEdges">`;

  // Layered dojo pixel backdrop
  svg += `<rect width="32" height="32" fill="${pal.bgTop}"/>`;
  svg += `<rect x="0" y="10" width="32" height="14" fill="${pal.bgMid}" opacity="0.55"/>`;
  svg += `<rect x="0" y="24" width="32" height="8" fill="${pal.bgBot}"/>`;
  // Pixel rays & elemental particles
  svg += `<rect x="13" y="1" width="6" height="22" fill="${accent}" opacity="0.16"/>`;
  svg += `<rect x="3" y="4" width="1" height="1" fill="${pal.spark}"/>`;
  svg += `<rect x="27" y="6" width="1" height="1" fill="${pal.spark}"/>`;
  svg += `<rect x="5" y="18" width="1" height="2" fill="${accent}"/>`;
  svg += `<rect x="26" y="15" width="1" height="2" fill="${accent}"/>`;

  // Weapon motif rising behind right shoulder
  if (weapon === 'spiritKatana' || weapon === 'crescentBlade' || weapon === 'greatsword' || weapon === 'dualKatana') {
    svg += `<rect x="24" y="3" width="2" height="17" fill="#0F172A"/>`;
    svg += `<rect x="25" y="4" width="1" height="15" fill="${weapon === 'crescentBlade' ? '#A855F7' : weapon === 'greatsword' ? '#EF4444' : '#E2E8F0'}"/>`;
    svg += `<rect x="23" y="19" width="4" height="1" fill="#FACC15"/>`;
    if (weapon === 'dualKatana') {
      svg += `<rect x="5" y="5" width="1" height="14" fill="#38BDF8"/>`;
    }
  } else if (weapon === 'staff' || weapon === 'scythe') {
    svg += `<rect x="25" y="4" width="1" height="24" fill="#78350F"/>`;
    if (weapon === 'scythe') {
      svg += `<rect x="18" y="3" width="8" height="2" fill="#EF4444"/>`;
      svg += `<rect x="17" y="5" width="2" height="2" fill="#DC2626"/>`;
    } else {
      svg += `<rect x="24" y="2" width="3" height="3" fill="${accent}"/>`;
      svg += `<rect x="25" y="3" width="1" height="1" fill="#FFFFFF"/>`;
    }
  } else if (weapon === 'shield') {
    svg += `<rect x="23" y="14" width="6" height="11" fill="${outfitSecondary}"/>`;
    svg += `<rect x="24" y="15" width="4" height="9" fill="${outfitPrimary}"/>`;
    svg += `<rect x="25" y="18" width="2" height="3" fill="#FACC15"/>`;
  } else if (weapon === 'gun') {
    svg += `<rect x="23" y="13" width="6" height="3" fill="#475569"/>`;
    svg += `<rect x="27" y="14" width="3" height="1" fill="#38BDF8"/>`;
  } else if (weapon === 'seriousFist') {
    svg += `<rect x="22" y="10" width="7" height="7" fill="#DC2626"/>`;
    svg += `<rect x="23" y="11" width="5" height="5" fill="#EF4444"/>`;
    svg += `<rect x="24" y="12" width="3" height="2" fill="#FCA5A5"/>`;
    svg += `<rect x="27" y="8" width="2" height="2" fill="#FEF08A"/>`;
    svg += `<rect x="27" y="17" width="2" height="2" fill="#FACC15"/>`;
  } else {
    svg += `<rect x="24" y="12" width="4" height="4" fill="${accent}"/>`;
    svg += `<rect x="25" y="13" width="2" height="2" fill="#FFFFFF"/>`;
  }

  // Cape / High Collar behind shoulders
  if (capeColor) {
    svg += `<rect x="4" y="20" width="24" height="12" fill="${hexDarken(capeColor, 0.2)}"/>`;
    svg += `<rect x="6" y="19" width="20" height="4" fill="${capeColor}"/>`;
  }

  // Back Hair Layer for long hair styles
  if (hairStyle === 'longDark' || hairStyle === 'mane' || hairStyle === 'ponytail') {
    svg += `<rect x="7" y="10" width="18" height="14" fill="${hairShade}"/>`;
    svg += `<rect x="8" y="9" width="16" height="12" fill="${hairColor}"/>`;
  }

  // Neck & Chest / Shoulders / Outfit
  svg += `<rect x="13" y="19" width="6" height="4" fill="${skinShade}"/>`;
  svg += `<rect x="14" y="19" width="4" height="3" fill="${skin}"/>`;

  svg += `<rect x="5" y="22" width="22" height="10" fill="${OUTLINE}"/>`;
  svg += `<rect x="6" y="23" width="20" height="9" fill="${outfitPrimary}"/>`;
  svg += `<rect x="6" y="23" width="4" height="9" fill="${outfitShade}"/>`;
  svg += `<rect x="22" y="23" width="4" height="9" fill="${outfitShade}"/>`;
  // Scarf / Collar / Vest / Armor details
  svg += `<rect x="11" y="22" width="10" height="10" fill="${outfitSecondary}"/>`;
  svg += `<rect x="13" y="23" width="6" height="9" fill="${outfitPrimary}"/>`;
  svg += `<rect x="15" y="24" width="2" height="6" fill="${accent}"/>`;

  // Anime Head & Jawline (Front / 3-4 bust view)
  svg += `<rect x="9" y="6" width="14" height="1" fill="${OUTLINE}"/>`;
  svg += `<rect x="8" y="7" width="1" height="11" fill="${OUTLINE}"/>`;
  svg += `<rect x="23" y="7" width="1" height="11" fill="${OUTLINE}"/>`;
  svg += `<rect x="9" y="7" width="14" height="12" fill="${skin}"/>`;
  // Chin & jawline pixel taper
  svg += `<rect x="9" y="18" width="14" height="1" fill="${skinShade}"/>`;
  svg += `<rect x="11" y="19" width="10" height="1" fill="${OUTLINE}"/>`;
  svg += `<rect x="10" y="18" width="1" height="1" fill="${OUTLINE}"/>`;
  svg += `<rect x="21" y="18" width="1" height="1" fill="${OUTLINE}"/>`;
  // Subtle forehead shadow under hair
  svg += `<rect x="9" y="10" width="14" height="1" fill="${skinShade}"/>`;

  // Expressive Anime Eyes + Highlights
  svg += `<rect x="11" y="12" width="3" height="1" fill="${OUTLINE}"/>`;
  svg += `<rect x="18" y="12" width="3" height="1" fill="${OUTLINE}"/>`;
  svg += `<rect x="11" y="13" width="3" height="2" fill="#FFFFFF"/>`;
  svg += `<rect x="18" y="13" width="3" height="2" fill="#FFFFFF"/>`;
  svg += `<rect x="12" y="13" width="2" height="2" fill="${eyeColor}"/>`;
  svg += `<rect x="18" y="13" width="2" height="2" fill="${eyeColor}"/>`;
  svg += `<rect x="12" y="13" width="1" height="1" fill="#FFFFFF"/>`;
  svg += `<rect x="18" y="13" width="1" height="1" fill="#FFFFFF"/>`;

  // Nose & Confident Anime Mouth
  svg += `<rect x="15" y="15" width="1" height="1" fill="${skinShade}"/>`;
  svg += `<rect x="14" y="17" width="4" height="1" fill="${hexDarken(skin, 0.35)}"/>`;
  if (scarOrMark) {
    svg += `<rect x="10" y="15" width="1" height="2" fill="#DC2626"/>`;
  }

  // Hair, Helmets, Hoods, Crowns & Masks
  if (hairStyle === 'helmet') {
    svg += `<rect x="8" y="5" width="16" height="7" fill="${outfitPrimary}"/>`;
    svg += `<rect x="9" y="4" width="14" height="2" fill="${outfitSecondary}"/>`;
    svg += `<rect x="10" y="12" width="12" height="3" fill="${OUTLINE}"/>`;
    svg += `<rect x="12" y="13" width="2" height="1" fill="${eyeColor}"/>`;
    svg += `<rect x="18" y="13" width="2" height="1" fill="${eyeColor}"/>`;
  } else if (hairStyle === 'skullMask') {
    svg += `<rect x="8" y="5" width="16" height="6" fill="#F8FAFC"/>`;
    svg += `<rect x="7" y="4" width="2" height="4" fill="#CBD5E1"/>`;
    svg += `<rect x="23" y="4" width="2" height="4" fill="#CBD5E1"/>`;
    svg += `<rect x="11" y="13" width="3" height="2" fill="${OUTLINE}"/>`;
    svg += `<rect x="18" y="13" width="3" height="2" fill="${OUTLINE}"/>`;
    svg += `<rect x="12" y="13" width="1" height="1" fill="${eyeColor}"/>`;
    svg += `<rect x="19" y="13" width="1" height="1" fill="${eyeColor}"/>`;
  } else if (hairStyle === 'hood') {
    svg += `<rect x="7" y="4" width="18" height="6" fill="${outfitPrimary}"/>`;
    svg += `<rect x="7" y="10" width="2" height="9" fill="${outfitPrimary}"/>`;
    svg += `<rect x="23" y="10" width="2" height="9" fill="${outfitPrimary}"/>`;
    svg += `<rect x="10" y="9" width="12" height="2" fill="${hairColor}"/>`;
  } else if (hairStyle === 'bald') {
    // Classic anime bald dome shine + serious determined brow
    svg += `<rect x="11" y="7" width="3" height="1" fill="#FFFFFF"/>`;
    svg += `<rect x="12" y="8" width="2" height="1" fill="#FEF9C3"/>`;
    svg += `<rect x="11" y="11" width="3" height="1" fill="${OUTLINE}"/>`;
    svg += `<rect x="18" y="11" width="3" height="1" fill="${OUTLINE}"/>`;
  } else {
    // Base hair crown + bangs
    svg += `<rect x="8" y="5" width="16" height="5" fill="${hairColor}"/>`;
    svg += `<rect x="10" y="6" width="12" height="1" fill="${hairHi}"/>`;
    svg += `<rect x="8" y="10" width="2" height="5" fill="${hairColor}"/>`;
    svg += `<rect x="22" y="10" width="2" height="5" fill="${hairColor}"/>`;
    svg += `<rect x="10" y="10" width="2" height="2" fill="${hairColor}"/>`;
    svg += `<rect x="15" y="10" width="2" height="3" fill="${hairColor}"/>`;
    svg += `<rect x="${asymmetricBangs ? 20 : 18}" y="10" width="2" height="2" fill="${hairColor}"/>`;

    if (hairStyle === 'spiky' || hairStyle === 'wild') {
      svg += `<rect x="7" y="3" width="3" height="3" fill="${hairColor}"/>`;
      svg += `<rect x="12" y="2" width="3" height="3" fill="${hairColor}"/>`;
      svg += `<rect x="17" y="2" width="3" height="3" fill="${hairColor}"/>`;
      svg += `<rect x="22" y="3" width="3" height="3" fill="${hairColor}"/>`;
    } else if (hairStyle === 'crown') {
      svg += `<rect x="11" y="2" width="2" height="3" fill="#FDE047"/>`;
      svg += `<rect x="15" y="1" width="2" height="4" fill="#FDE047"/>`;
      svg += `<rect x="19" y="2" width="2" height="3" fill="#FDE047"/>`;
      svg += `<rect x="11" y="4" width="10" height="1" fill="#F59E0B"/>`;
    } else if (hairStyle === 'tufts') {
      svg += `<rect x="10" y="2" width="2" height="3" fill="${hairColor}"/>`;
      svg += `<rect x="15" y="3" width="2" height="2" fill="${hairColor}"/>`;
      svg += `<rect x="20" y="2" width="2" height="3" fill="${hairColor}"/>`;
    } else if (hairStyle === 'bandana') {
      svg += `<rect x="8" y="8" width="16" height="2" fill="${outfitSecondary}"/>`;
      svg += `<rect x="13" y="8" width="6" height="2" fill="#CBD5E1"/>`;
    } else if (hairStyle === 'bob') {
      svg += `<rect x="7" y="10" width="2" height="8" fill="${hairColor}"/>`;
      svg += `<rect x="23" y="10" width="2" height="8" fill="${hairColor}"/>`;
    }
  }

  // Rarity pixel gem corner indicator
  if (hero.rarity === 'God') {
    svg += `<rect x="2" y="2" width="1" height="1" fill="#EC4899"/>`;
    svg += `<rect x="3" y="2" width="1" height="1" fill="#FACC15"/>`;
    svg += `<rect x="4" y="2" width="1" height="1" fill="#22C55E"/>`;
    svg += `<rect x="3" y="3" width="1" height="1" fill="#38BDF8"/>`;
  } else if (hero.rarity === 'Divine' || hero.rarity === 'Secret' || hero.rarity === 'Mythic') {
    svg += `<rect x="2" y="2" width="2" height="2" fill="#FDE047"/>`;
  }

  svg += `</svg>`;
  const dataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  PIXEL_BUST_CACHE.set(hero.id, dataUrl);
  return dataUrl;
}

/**
 * Detailed 32x32 16-bit Side-View Anime Character Sprite for Arena Combat
 */
export const HeroPixelSprite: React.FC<HeroPixelSpriteProps> = React.memo(({
  recipe,
  heroId,
  size = 86,
  flip = false,
  awakened = false,
  casting = false,
  angry = false,
  punching = false,
  mutation = 'none',
  className = '',
}) => {
  const mutClass = HERO_MUTATION_CLASS[mutation] || '';
  const {
    skin,
    hairStyle,
    hairColor,
    outfitPrimary,
    outfitSecondary,
    eyeColor,
    weapon,
    auraColor,
    capeColor,
  } = recipe;

  const isSaitama = heroId === 'saitama_serious' || weapon === 'seriousFist';
  const skinShade = hexDarken(skin, 0.16);
  const hairShade = hexDarken(hairColor, 0.25);
  const outfitShade = hexDarken(outfitPrimary, 0.25);

  if (isSaitama) {
    const isFurious = angry || punching || casting;
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        shapeRendering="crispEdges"
        className={`pixelated select-none overflow-visible ${casting ? 'animate-cast-aura' : ''} ${mutClass} ${className}`}
        style={{ transform: flip ? 'scaleX(-1)' : undefined }}
        aria-hidden="true"
      >
        {/* Ground Hero Shadow */}
        <ellipse
          cx="15.5"
          cy="30"
          rx={punching ? 11 : 9}
          ry="1.8"
          fill={isFurious ? '#7F1D1D' : '#000000'}
          opacity={isFurious ? 0.65 : 0.55}
        />

        {/* Radiant Hero God Aura Motes */}
        <g opacity={isFurious ? 1 : 0.85}>
          <rect x="2" y="7" width="1" height="3" fill={isFurious ? '#EF4444' : '#38BDF8'} />
          <rect x="4" y="4" width="2" height="1" fill="#FEF08A" />
          <rect x="26" y="4" width="2" height="1" fill="#FEF08A" />
          <rect x="28" y="9" width="1" height="3" fill={isFurious ? '#F97316' : '#EC4899'} />
          <rect x="2" y="19" width="2" height="2" fill={isFurious ? '#FDE047' : '#38BDF8'} />
          <rect x="28" y="19" width="1" height="2" fill={isFurious ? '#EF4444' : '#FACC15'} />
          {(awakened || isFurious) && (
            <>
              <rect x="9" y="1" width="13" height="1" fill={isFurious ? '#FCA5A5' : '#FDE047'} />
              <rect x="8" y="2" width="2" height="1" fill={isFurious ? '#EF4444' : '#38BDF8'} />
              <rect x="21" y="2" width="2" height="1" fill={isFurious ? '#EF4444' : '#EC4899'} />
            </>
          )}
        </g>

        {/* Flowing Animated Snow-White Hero Cape */}
        <g className="animate-saitama-cape">
          <rect x="2" y="15" width="8" height="11" fill="#090D16" />
          <rect x="3" y="16" width="7" height="9" fill="#E2E8F0" />
          <rect x="4" y="16" width="6" height="8" fill="#FFFFFF" />
          <rect x="0" y="19" width="3" height="6" fill="#CBD5E1" />
          <rect x="1" y="19" width="2" height="5" fill="#F8FAFC" />
          {/* Cape Shadow Fold */}
          <rect x="4" y="21" width="4" height="3" fill="#CBD5E1" />
        </g>

        {/* Sculpted Hero Legs & Gleaming Crimson Boots */}
        <rect x="11" y="22" width="4" height="5" fill="#090D16" />
        <rect x="16" y="22" width="4" height="5" fill="#090D16" />
        <rect x="12" y="22" width="2" height="4" fill="#CA8A04" />
        <rect x="17" y="22" width="2" height="4" fill="#FACC15" />
        <rect x="10" y="26" width="4" height="3" fill="#991B1B" />
        <rect x="11" y="26" width="3" height="2" fill="#EF4444" />
        <rect x="17" y="26" width="5" height="3" fill="#B91C1C" />
        <rect x="18" y="26" width="4" height="2" fill="#EF4444" />
        <rect x="19" y="26" width="2" height="1" fill="#FCA5A5" />

        {/* Back Arm (tucked heroic posture) */}
        <rect x="8" y="16" width="3" height="5" fill="#CA8A04" />
        <rect x="7" y="20" width="3" height="3" fill="#DC2626" />
        <rect x="8" y="20" width="2" height="1" fill="#FCA5A5" />

        {/* Golden Hero Jumpsuit Torso + Zipper + Cape Clasps + Belt */}
        <rect x="10" y="15" width="10" height="8" fill="#090D16" />
        <rect x="11" y="16" width="8" height="6" fill="#EAB308" />
        <rect x="12" y="16" width="6" height="5" fill="#FACC15" />
        {/* Heroic White Collar + Gold Cape Clasps */}
        <rect x="11" y="15" width="8" height="1" fill="#FFFFFF" />
        <rect x="10" y="15" width="2" height="2" fill="#090D16" />
        <rect x="11" y="15" width="1" height="1" fill="#FDE047" />
        <rect x="19" y="15" width="2" height="2" fill="#090D16" />
        <rect x="19" y="15" width="1" height="1" fill="#FDE047" />
        {/* Crisp Central Hero Zipper */}
        <rect x="16" y="16" width="1" height="4" fill="#F8FAFC" />
        {/* Hero Belt + Golden Buckle */}
        <rect x="11" y="20" width="8" height="2" fill="#1E293B" />
        <rect x="15" y="20" width="3" height="2" fill="#FACC15" />
        <rect x="16" y="20" width="1" height="1" fill="#FEF9C3" />

        {/* Ultra-Handsome Chiseled Hero Saitama Head */}
        <rect x="11" y="4" width="9" height="1" fill="#090D16" />
        <rect x="10" y="5" width="1" height="9" fill="#090D16" />
        <rect x="20" y="5" width="1" height="9" fill="#090D16" />
        <rect x="11" y="14" width="9" height="1" fill="#090D16" />
        <rect x="11" y="5" width="9" height="9" fill="#F6D5B8" />
        {/* Subtle Cheek & Jawline Sculpting */}
        <rect x="11" y="13" width="8" height="1" fill="#DFA67B" />
        <rect x="11" y="6" width="2" height="7" fill="#EBBF9B" />
        <rect x="15" y="8" width="4" height="2" fill="#FCE8D5" />
        {isFurious && <rect x="11" y="5" width="9" height="3" fill="#B87E5C" opacity="0.55" />}

        {/* Iconic Gleaming Saitama Head Star Shine */}
        <g className="animate-saitama-glint">
          <rect x="12" y="6" width="3" height="1" fill="#FFFFFF" />
          <rect x="13" y="5" width="1" height="3" fill="#FFFFFF" />
          <rect x="14" y="7" width="1" height="1" fill="#FEF08A" />
        </g>

        {/* Expressive Handsome Hero Eyes (Stoic Beauty vs Serious Rage Mode) */}
        {isFurious ? (
          <>
            {/* Intense Furrowed Serious Hero Brows + Glowing Piercing Eyes */}
            <rect x="15" y="8" width="2" height="1" fill="#090D16" />
            <rect x="17" y="9" width="3" height="1" fill="#090D16" />
            <rect x="16" y="10" width="3" height="2" fill="#FFFFFF" />
            <rect x="17" y="10" width="2" height="2" fill="#FDE047" />
            <rect x="18" y="10" width="1" height="1" fill="#FFFFFF" />
            {/* Sharp Serious Mouth */}
            <rect x="16" y="13" width="3" height="1" fill="#7C2D12" />
          </>
        ) : (
          <>
            {/* Sharp Calm Hero Brows + Luminous Anime Eyes */}
            <rect x="16" y="8" width="3" height="1" fill="#1E293B" />
            <rect x="16" y="9" width="3" height="2" fill="#FFFFFF" />
            <rect x="17" y="9" width="2" height="2" fill="#0F172A" />
            <rect x="17" y="9" width="1" height="1" fill="#38BDF8" />
            <rect x="18" y="9" width="1" height="1" fill="#FFFFFF" />
            {/* Calm Confident Hero Mouth */}
            <rect x="16" y="12" width="3" height="1" fill="#C28159" />
          </>
        )}

        {/* Front Hero Arm + Crimson Glove (Normal Stance vs Devastating Serious Punch!) */}
        {punching ? (
          <g>
            {/* Extended Rocket Punch Arm */}
            <rect x="17" y="15" width="7" height="3" fill="#FACC15" />
            <rect x="18" y="15" width="5" height="1" fill="#FEF08A" />
            {/* Massive Crimson Serious Hero Glove */}
            <rect x="23" y="13" width="7" height="6" fill="#090D16" />
            <rect x="24" y="14" width="6" height="4" fill="#DC2626" />
            <rect x="25" y="14" width="4" height="2" fill="#EF4444" />
            <rect x="27" y="14" width="2" height="1" fill="#FCA5A5" />
            {/* Wind Pressure & Shockwave Fist Flash */}
            <rect x="30" y="12" width="3" height="8" fill="#FEF08A" />
            <rect x="31" y="14" width="4" height="4" fill="#FFFFFF" />
            <rect x="29" y="10" width="2" height="2" fill="#EF4444" />
            <rect x="29" y="20" width="2" height="2" fill="#EF4444" />
          </g>
        ) : (
          <g>
            <rect x="17" y="16" width="4" height="3" fill="#FACC15" />
            <rect x="18" y="16" width="2" height="1" fill="#FEF08A" />
            <rect x="20" y="15" width="5" height="5" fill="#090D16" />
            <rect x="21" y="16" width="4" height="3" fill="#DC2626" />
            <rect x="22" y="16" width="2" height="1" fill="#FCA5A5" />
            {isFurious && (
              <>
                <rect x="25" y="14" width="2" height="2" fill="#FEF08A" />
                <rect x="25" y="19" width="2" height="2" fill="#EF4444" />
              </>
            )}
          </g>
        )}
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      shapeRendering="crispEdges"
      className={`pixelated select-none ${casting ? 'animate-cast-aura' : ''} ${mutClass} ${className}`}
      style={{ transform: flip ? 'scaleX(-1)' : undefined }}
      aria-hidden="true"
    >
      {/* Ground Pixel Shadow */}
      <ellipse cx="15.5" cy="30" rx="8.5" ry="1.6" fill="#000000" opacity="0.55" />

      {/* Awakening / Casting Pixel Aura */}
      {(auraColor || awakened || casting) && (
        <g opacity={casting ? 1 : awakened ? 0.92 : 0.65}>
          <rect x="3" y="8" width="1" height="2" fill={awakened ? '#FDE047' : auraColor} />
          <rect x="27" y="7" width="1" height="2" fill={awakened ? '#FDE047' : auraColor} />
          <rect x="2" y="18" width="1" height="3" fill={auraColor || '#FDE047'} />
          <rect x="29" y="16" width="1" height="3" fill={auraColor || '#FDE047'} />
          {awakened && (
            <>
              <rect x="11" y="1" width="9" height="1" fill="#FDE047" />
              <rect x="10" y="2" width="1" height="1" fill="#F59E0B" />
              <rect x="20" y="2" width="1" height="1" fill="#F59E0B" />
            </>
          )}
          {casting && (
            <>
              <rect x="4" y="12" width="2" height="2" fill="#FFFFFF" />
              <rect x="26" y="12" width="2" height="2" fill="#FFFFFF" />
            </>
          )}
        </g>
      )}

      {/* Flowing Anime Coat / Cape */}
      {capeColor && (
        <g>
          <rect x="4" y="15" width="6" height="10" fill={OUTLINE} />
          <rect x="5" y="16" width="5" height="8" fill={capeColor} />
          <rect x="2" y="19" width="3" height="6" fill={capeColor} />
        </g>
      )}

      {/* Back Hair Layer */}
      {(hairStyle === 'longDark' || hairStyle === 'ponytail' || hairStyle === 'mane') && (
        <g>
          <rect x="7" y="6" width="4" height="11" fill={hairShade} />
          <rect x="5" y="10" width="3" height="6" fill={hairColor} />
        </g>
      )}

      {/* Back Arm */}
      <rect x="8" y="16" width="3" height="5" fill={outfitShade} />
      <rect x="8" y="21" width="2" height="2" fill={skinShade} />

      {/* Legs & Anime Boots in Combat Stance */}
      <rect x="11" y="22" width="4" height="5" fill={OUTLINE} />
      <rect x="16" y="22" width="4" height="5" fill={OUTLINE} />
      <rect x="12" y="22" width="2" height="4" fill={outfitShade} />
      <rect x="17" y="22" width="2" height="4" fill={outfitPrimary} />
      <rect x="10" y="27" width="4" height="2" fill="#0F172A" />
      <rect x="17" y="27" width="5" height="2" fill="#1E293B" />

      {/* Torso / Jacket / Armor / Belt */}
      <rect x="10" y="15" width="10" height="8" fill={OUTLINE} />
      <rect x="11" y="16" width="8" height="6" fill={outfitPrimary} />
      <rect x="14" y="16" width="4" height="5" fill={outfitSecondary} />
      <rect x="11" y="20" width="8" height="1" fill={outfitSecondary} />
      {/* Collar */}
      <rect x="12" y="15" width="6" height="1" fill={outfitSecondary} />

      {/* Side-facing Shaded Anime Head */}
      <rect x="11" y="5" width="9" height="1" fill={OUTLINE} />
      <rect x="10" y="6" width="1" height="8" fill={OUTLINE} />
      <rect x="20" y="6" width="1" height="8" fill={OUTLINE} />
      <rect x="11" y="6" width="9" height="8" fill={skin} />
      <rect x="11" y="13" width="8" height="1" fill={skinShade} />

      {/* Expressive Anime Eye + Eyebrow */}
      <rect x="16" y="8" width="3" height="1" fill={OUTLINE} />
      <rect x="16" y="9" width="3" height="2" fill="#FFFFFF" />
      <rect x="17" y="9" width="2" height="2" fill={eyeColor} />
      <rect x="17" y="9" width="1" height="1" fill="#FFFFFF" />

      {/* Hair / Mask / Helmet */}
      {hairStyle === 'crown' && (
        <g>
          <rect x="10" y="4" width="11" height="3" fill={hairColor} />
          <rect x="12" y="1" width="2" height="3" fill="#FDE047" />
          <rect x="15" y="1" width="2" height="3" fill="#FDE047" />
          <rect x="18" y="1" width="2" height="3" fill="#FDE047" />
          <rect x="12" y="3" width="8" height="1" fill="#F59E0B" />
        </g>
      )}
      {hairStyle === 'tufts' && (
        <g>
          <rect x="10" y="4" width="11" height="3" fill={hairColor} />
          <rect x="11" y="1" width="2" height="3" fill={hairColor} />
          <rect x="14" y="2" width="2" height="2" fill={hairColor} />
          <rect x="18" y="1" width="2" height="3" fill={hairColor} />
        </g>
      )}
      {hairStyle === 'spiky' && (
        <g>
          <rect x="10" y="4" width="11" height="3" fill={hairColor} />
          <rect x="8" y="3" width="3" height="3" fill={hairColor} />
          <rect x="13" y="1" width="3" height="3" fill={hairColor} />
          <rect x="18" y="2" width="3" height="3" fill={hairColor} />
        </g>
      )}
      {hairStyle === 'longDark' && (
        <g>
          <rect x="10" y="4" width="11" height="3" fill={hairColor} />
          <rect x="9" y="6" width="3" height="10" fill={hairColor} />
        </g>
      )}
      {hairStyle === 'mane' && (
        <g>
          <rect x="9" y="3" width="12" height="4" fill={hairColor} />
          <rect x="8" y="6" width="3" height="8" fill={hairColor} />
          <rect x="19" y="5" width="3" height="3" fill={hairColor} />
        </g>
      )}
      {hairStyle === 'skullMask' && (
        <g>
          <rect x="10" y="4" width="11" height="4" fill="#F8FAFC" />
          <rect x="9" y="2" width="2" height="3" fill="#CBD5E1" />
          <rect x="18" y="2" width="2" height="3" fill="#CBD5E1" />
          <rect x="16" y="9" width="3" height="2" fill="#090D16" />
          <rect x="17" y="9" width="1" height="1" fill={eyeColor} />
        </g>
      )}
      {hairStyle === 'helmet' && (
        <g>
          <rect x="9" y="3" width="13" height="5" fill={outfitPrimary} />
          <rect x="11" y="2" width="9" height="1" fill={outfitSecondary} />
          <rect x="16" y="9" width="4" height="2" fill="#090D16" />
          <rect x="17" y="9" width="1" height="1" fill={eyeColor} />
        </g>
      )}
      {hairStyle === 'hood' && (
        <g>
          <rect x="9" y="3" width="13" height="4" fill={outfitPrimary} />
          <rect x="9" y="7" width="3" height="7" fill={outfitPrimary} />
          <rect x="13" y="6" width="7" height="1" fill={hairColor} />
        </g>
      )}
      {hairStyle === 'bandana' && (
        <g>
          <rect x="10" y="4" width="11" height="3" fill={hairColor} />
          <rect x="10" y="6" width="11" height="2" fill={outfitSecondary} />
          <rect x="7" y="7" width="3" height="1" fill={outfitSecondary} />
        </g>
      )}
      {hairStyle === 'bald' && (
        <g>
          <rect x="12" y="6" width="2" height="1" fill="#FFFFFF" />
          <rect x="13" y="7" width="1" height="1" fill="#FEF08A" />
          <rect x="16" y="7" width="3" height="1" fill="#090D16" />
        </g>
      )}
      {(hairStyle === 'slick' ||
        hairStyle === 'bob' ||
        hairStyle === 'ponytail' ||
        hairStyle === 'wild' ||
        hairStyle === 'slime') && (
        <g>
          <rect x="10" y="4" width="11" height="3" fill={hairColor} />
          {hairStyle === 'bob' && <rect x="9" y="6" width="3" height="7" fill={hairColor} />}
          {hairStyle === 'wild' && (
            <>
              <rect x="8" y="3" width="3" height="3" fill={hairColor} />
              <rect x="18" y="3" width="3" height="2" fill={hairColor} />
            </>
          )}
        </g>
      )}

      {/* Extended Front Arm */}
      <rect x="17" y="16" width="4" height="3" fill={outfitPrimary} />
      <rect x="20" y="17" width="3" height="2" fill={skin} />

      {/* Weapons Held Forward */}
      {weapon === 'spiritKatana' && (
        <g>
          <rect x="22" y="5" width="2" height="13" fill="#38BDF8" />
          <rect x="23" y="6" width="1" height="10" fill="#E0F2FE" />
          <rect x="21" y="17" width="4" height="1" fill="#F59E0B" />
        </g>
      )}
      {weapon === 'crescentBlade' && (
        <g>
          <rect x="22" y="4" width="3" height="13" fill="#1E1B2E" />
          <rect x="23" y="5" width="2" height="11" fill="#A855F7" />
          <rect x="21" y="17" width="4" height="1" fill="#64748B" />
        </g>
      )}
      {weapon === 'greatsword' && (
        <g>
          <rect x="22" y="3" width="4" height="15" fill="#334155" />
          <rect x="23" y="4" width="2" height="13" fill="#EF4444" />
          <rect x="21" y="17" width="6" height="2" fill="#DC2626" />
        </g>
      )}
      {weapon === 'dualKatana' && (
        <g>
          <rect x="23" y="6" width="2" height="12" fill="#E2E8F0" />
          <rect x="6" y="11" width="2" height="10" fill="#A855F7" />
          <rect x="21" y="17" width="4" height="1" fill="#F59E0B" />
        </g>
      )}
      {weapon === 'gauntlets' && (
        <g>
          <rect x="21" y="15" width="5" height="5" fill="#FACC15" />
          <rect x="23" y="14" width="3" height="3" fill="#FEF08A" />
        </g>
      )}
      {weapon === 'flameClaws' && (
        <g>
          <rect x="21" y="14" width="5" height="5" fill="#F97316" />
          <rect x="24" y="13" width="3" height="4" fill="#FDE047" />
        </g>
      )}
      {weapon === 'staff' && (
        <g>
          <rect x="22" y="6" width="2" height="20" fill="#92400E" />
          <rect x="21" y="3" width="4" height="4" fill={auraColor || '#38BDF8'} />
          <rect x="22" y="4" width="2" height="2" fill="#FFFFFF" />
        </g>
      )}
      {weapon === 'scythe' && (
        <g>
          <rect x="22" y="5" width="2" height="21" fill="#475569" />
          <rect x="18" y="3" width="9" height="3" fill="#EF4444" />
          <rect x="17" y="6" width="3" height="3" fill="#DC2626" />
        </g>
      )}
      {weapon === 'orb' && (
        <g>
          <rect x="22" y="12" width="5" height="5" fill={auraColor || '#FACC15'} />
          <rect x="23" y="13" width="3" height="3" fill="#FFFFFF" />
        </g>
      )}
      {weapon === 'shield' && (
        <g>
          <rect x="21" y="12" width="6" height="11" fill={outfitSecondary} />
          <rect x="22" y="13" width="4" height="9" fill={outfitPrimary} />
          <rect x="23" y="16" width="2" height="3" fill="#FACC15" />
        </g>
      )}
      {weapon === 'gun' && (
        <g>
          <rect x="21" y="15" width="8" height="3" fill="#475569" />
          <rect x="27" y="15" width="4" height="2" fill="#38BDF8" />
          <rect x="22" y="18" width="2" height="3" fill="#1E293B" />
        </g>
      )}
      {weapon === 'daggers' && (
        <g>
          <rect x="22" y="15" width="5" height="2" fill="#CBD5E1" />
          <rect x="22" y="18" width="4" height="1" fill="#94A3B8" />
        </g>
      )}
    </svg>
  );
});

interface ProjectileBurstSpriteProps {
  element: ElementType;
  weapon?: WeaponStyle;
  isUlt: boolean;
  fromSide: 'ally' | 'enemy';
}

export const ProjectileBurstSprite: React.FC<ProjectileBurstSpriteProps> = React.memo(({
  element,
  weapon,
  isUlt,
  fromSide,
}) => {
  const palettes: Record<ElementType, { core: string; outer: string }> = {
    Fire: { core: '#FEF08A', outer: '#F97316' },
    Water: { core: '#E0F2FE', outer: '#0EA5E9' },
    Nature: { core: '#D1FAE5', outer: '#10B981' },
    Light: { core: '#FFFFFF', outer: '#FACC15' },
    Dark: { core: '#F5D0FE', outer: '#9333EA' },
  };
  const pal = palettes[element];
  const isSeriousUlt = weapon === 'seriousFist' && isUlt;
  const size = isSeriousUlt ? 96 : isUlt ? 68 : 46;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className="pixelated"
      style={{ transform: fromSide === 'enemy' ? 'scaleX(-1)' : undefined }}
      aria-hidden="true"
    >
      {weapon === 'crescentBlade' || weapon === 'spiritKatana' || weapon === 'greatsword' ? (
        <g>
          <rect x="8" y="2" width="3" height="2" fill={pal.outer} />
          <rect x="10" y="4" width="3" height="8" fill={pal.outer} />
          <rect x="11" y="5" width="2" height="6" fill={pal.core} />
          <rect x="8" y="12" width="3" height="2" fill={pal.outer} />
          <rect x="3" y="6" width="5" height="1" fill={pal.outer} />
          <rect x="1" y="9" width="6" height="1" fill={pal.core} />
        </g>
      ) : weapon === 'flameClaws' || weapon === 'gauntlets' ? (
        <g>
          <rect x="6" y="4" width="6" height="8" fill={pal.outer} />
          <rect x="8" y="6" width="5" height="4" fill={pal.core} />
          <rect x="1" y="5" width="4" height="2" fill={pal.outer} />
          <rect x="2" y="8" width="5" height="2" fill={pal.core} />
          <rect x="1" y="11" width="4" height="1" fill={pal.outer} />
        </g>
      ) : weapon === 'seriousFist' ? (
        <g>
          <rect x="2" y="1" width="12" height="14" fill="#DC2626" />
          <rect x="5" y="3" width="9" height="10" fill="#F97316" />
          <rect x="7" y="4" width="8" height="8" fill="#FACC15" />
          <rect x="10" y="5" width="6" height="6" fill="#FFFFFF" />
          <rect x="0" y="3" width="5" height="2" fill="#FEF08A" />
          <rect x="0" y="7" width="6" height="2" fill="#FFFFFF" />
          <rect x="0" y="11" width="5" height="2" fill="#FEF08A" />
        </g>
      ) : (
        <g>
          <rect x="0" y="6" width="12" height="4" fill={pal.outer} />
          <rect x="2" y="7" width="12" height="2" fill={pal.core} />
          <rect x="11" y="5" width="3" height="6" fill={pal.outer} />
          <rect x="13" y="6" width="2" height="4" fill={pal.core} />
        </g>
      )}
    </svg>
  );
});

interface HeroPortraitProps {
  hero: HeroTemplate;
  size?: number;
  awakened?: boolean;
  preferSprite?: boolean;
  mutation?: HeroMutation;
  className?: string;
}

const ELEMENT_CARD_BACKDROP: Record<ElementType, { grad: string; accent: string }> = {
  Fire: { grad: 'from-[#431407] via-[#7F1D1D] to-[#1C0A0A]', accent: '#FB923C' },
  Water: { grad: 'from-[#0C4A6E] via-[#1E3A8A] to-[#091229]', accent: '#38BDF8' },
  Nature: { grad: 'from-[#064E3B] via-[#14532D] to-[#081A13]', accent: '#34D399' },
  Light: { grad: 'from-[#713F12] via-[#854D0E] to-[#1E1508]', accent: '#FDE047' },
  Dark: { grad: 'from-[#3B0764] via-[#1E1B4B] to-[#0B0818]', accent: '#C084FC' },
};

export const HeroPortrait: React.FC<HeroPortraitProps> = React.memo(({
  hero,
  size = 64,
  awakened = false,
  preferSprite = false,
  mutation = 'none',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const generatedBustUrl = useMemo(() => buildPixelBustDataUrl(hero), [hero]);
  const mutClass = HERO_MUTATION_CLASS[mutation] || '';

  if (!preferSprite) {
    const src = hero.sprite.generatedPortrait && !imgFailed ? hero.sprite.generatedPortrait : generatedBustUrl;
    return (
      <img
        src={src}
        alt={hero.name}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => {
          if (!imgFailed) setImgFailed(true);
        }}
        className={`pixelated object-cover rounded-sm block ${mutClass} ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  const theme = ELEMENT_CARD_BACKDROP[hero.element];

  return (
    <div
      className={`relative flex items-center justify-center bg-gradient-to-b ${theme.grad} rounded-sm overflow-hidden ${className}`}
      style={{ width: size, height: size }}
    >
      <HeroPixelSprite
        heroId={hero.id}
        recipe={hero.sprite}
        size={Math.round(size * 0.94)}
        awakened={awakened}
        mutation={mutation}
        className="relative z-10"
      />
    </div>
  );
});

interface HeroCoverCardProps {
  hero: HeroTemplate;
  rarityLabel: string;
  rarityTextClass: string;
  rarityBorderClass: string;
  rarityGlowClass?: string;
  badgeText?: string;
  size?: 'md' | 'lg';
}

export const HeroCoverCard: React.FC<HeroCoverCardProps> = React.memo(({
  hero,
  rarityLabel,
  rarityTextClass,
  rarityBorderClass,
  rarityGlowClass = '',
  badgeText,
  size = 'lg',
}) => {
  const theme = ELEMENT_CARD_BACKDROP[hero.element];
  const imgSize = size === 'lg' ? 164 : 116;

  const isGod = hero.rarity === 'God';
  return (
    <div
      className={`relative ${isGod ? 'bg-god-rainbow' : `bg-gradient-to-b ${theme.grad}`} border-2 ${rarityBorderClass} ${rarityGlowClass} p-3 flex flex-col items-center text-center shadow-[0_6px_0_#070910] overflow-hidden`}
    >
      {/* Top Rarity Strip */}
      <div className="w-full flex items-center justify-between gap-2 mb-2 pb-1.5 border-b border-white/15">
        <div className="flex items-center gap-1.5 min-w-0">
          <RaritySymbolArt rarity={hero.rarity} size={18} />
          <span className={`font-pixel text-[10px] ${rarityTextClass} truncate`}>{rarityLabel}</span>
        </div>
        {badgeText && (
          <span className="font-pixel text-[9px] bg-amber-400 text-slate-950 font-bold px-1.5 py-0.5 shrink-0">
            {badgeText}
          </span>
        )}
      </div>

      {/* Framed Pixel Cover Artwork */}
      <div className={`relative border-2 ${isGod ? 'border-god-rainbow' : 'border-amber-300/60'} bg-[#090D16] shadow-[inset_0_0_14px_rgba(0,0,0,0.85)] overflow-hidden`}>
        <HeroPortrait hero={hero} size={imgSize} />
        <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-2 py-1">
          <div className="text-[9px] font-mono-num text-amber-200 tracking-wide uppercase truncate">
            {hero.animeOrigin}
          </div>
        </div>
      </div>

      {/* Hero Name & Skill Caption */}
      <div className="mt-2.5 w-full space-y-1">
        <div className="font-pixel text-sm text-white drop-shadow-[0_1px_2px_#000] truncate">
          {hero.name}
        </div>
        <div className="text-[10px] font-mono-num text-slate-200">
          {hero.stars >= 250 ? '1★ DEUS (250★)' : hero.stars >= 15 ? `${hero.stars}★ DEUS` : '★'.repeat(Math.min(9, hero.stars))} · {hero.role} · {hero.element}
        </div>
        {size === 'lg' && (
          <div className="text-[11px] text-sky-200 bg-black/40 border border-white/10 px-2 py-1 mt-1 truncate">
            Suprema: <strong className="text-amber-300">{hero.skill.name}</strong>
          </div>
        )}
      </div>
    </div>
  );
});

interface EnemyPixelSpriteProps {
  element: ElementType;
  isBoss?: boolean;
  role?: RoleType;
  name?: string;
  size?: number;
  className?: string;
}

/**
 * Full 32x32 16-bit Side-View Anime Enemy & Boss Character Sprite facing LEFT toward the player's squad.
 */
export const EnemyPixelSprite: React.FC<EnemyPixelSpriteProps> = React.memo(({
  element,
  isBoss = false,
  role = 'Fighter',
  name = '',
  size = 86,
  className = '',
}) => {
  const palettes: Record<
    ElementType,
    { coat: string; trim: string; hair: string; eye: string; skin: string; aura: string }
  > = {
    Fire: { coat: '#7F1D1D', trim: '#F97316', hair: '#FDE047', eye: '#FEF08A', skin: '#F2C6A5', aura: '#FB923C' },
    Water: { coat: '#1E3A8A', trim: '#38BDF8', hair: '#93C5FD', eye: '#E0F2FE', skin: '#E9C9B8', aura: '#38BDF8' },
    Nature: { coat: '#14532D', trim: '#22C55E', hair: '#4ADE80', eye: '#FEF08A', skin: '#E5C8A6', aura: '#34D399' },
    Light: { coat: '#78350F', trim: '#FACC15', hair: '#FEF08A', eye: '#FFFFFF', skin: '#F5D6BA', aura: '#FDE047' },
    Dark: { coat: '#312E81', trim: '#A855F7', hair: '#C4B5FD', eye: '#F43F5E', skin: '#D8DEE9', aura: '#C084FC' },
  };
  const c = palettes[element];
  const coatShade = hexDarken(c.coat, 0.28);
  const skinShade = hexDarken(c.skin, 0.16);
  const lower = name.toLowerCase();
  const isGunner = role === 'Ranged' || lower.includes('fuzil') || lower.includes('gun') || lower.includes('atirador');
  const isTank = role === 'Tank';

  // Side-profile 32x32 full-body anime villain / boss facing LEFT
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      shapeRendering="crispEdges"
      className={`pixelated select-none ${className}`}
      aria-hidden="true"
    >
      <ellipse cx="16.5" cy="30" rx={isBoss ? 10 : 8.5} ry="1.6" fill="#000000" opacity="0.58" />

      {/* Boss Aura & Crown/Horns */}
      {isBoss && (
        <g>
          <rect x="2" y="7" width="1" height="2" fill={c.aura} />
          <rect x="28" y="9" width="1" height="3" fill={c.aura} />
          <rect x="13" y="1" width="2" height="3" fill={c.trim} />
          <rect x="19" y="1" width="2" height="3" fill={c.trim} />
          <rect x="15" y="2" width="4" height="1" fill="#FACC15" />
        </g>
      )}

      {/* Flowing Villain Cape / Scarf to the right */}
      <rect x="21" y="15" width="7" height="9" fill={OUTLINE} />
      <rect x="21" y="16" width="6" height="7" fill={coatShade} />
      <rect x="26" y="18" width="3" height="5" fill={c.trim} opacity="0.85" />

      {/* Anime Hair Silhouette (spiky/swept back) */}
      <rect x="11" y="4" width="11" height="3" fill={c.hair} />
      <rect x="20" y="5" width="4" height="5" fill={c.hair} />
      <rect x="22" y="7" width="3" height="3" fill={c.hair} />
      {!isTank && <rect x="10" y="3" width="3" height="2" fill={c.hair} />}

      {/* Side-profile Anime Face facing LEFT */}
      <rect x="11" y="6" width="9" height="8" fill={OUTLINE} />
      <rect x="12" y="6" width="8" height="7" fill={c.skin} />
      <rect x="12" y="12" width="7" height="1" fill={skinShade} />

      {/* Expressive Fierce Anime Eye facing LEFT */}
      <rect x="13" y="8" width="3" height="1" fill={OUTLINE} />
      <rect x="13" y="9" width="3" height="2" fill="#FFFFFF" />
      <rect x="13" y="9" width="2" height="2" fill={c.eye} />
      <rect x="14" y="9" width="1" height="1" fill="#FFFFFF" />

      {/* Armor / Kabuto for Tanks */}
      {isTank && (
        <g>
          <rect x="11" y="4" width="10" height="4" fill={c.coat} />
          <rect x="12" y="3" width="8" height="1" fill={c.trim} />
          <rect x="10" y="4" width="2" height="2" fill="#FACC15" />
        </g>
      )}

      {/* Anime Jacket / Armor Torso */}
      <rect x="12" y="14" width="10" height="9" fill={OUTLINE} />
      <rect x="13" y="15" width="8" height="7" fill={c.coat} />
      <rect x="13" y="16" width="4" height="5" fill={c.trim} />
      <rect x="13" y="20" width="8" height="1" fill={c.trim} />

      {/* Legs & Tall Anime Boots */}
      <rect x="12" y="23" width="4" height="4" fill={OUTLINE} />
      <rect x="17" y="23" width="4" height="4" fill={OUTLINE} />
      <rect x="13" y="23" width="2" height="4" fill="#1E293B" />
      <rect x="18" y="23" width="2" height="4" fill="#1E293B" />
      <rect x="10" y="27" width="5" height="2" fill="#090D16" />
      <rect x="17" y="27" width="4" height="2" fill="#0F172A" />

      {/* Front Arm Extended Left */}
      <rect x="9" y="16" width="5" height="3" fill={c.coat} />
      <rect x="8" y="17" width="2" height="2" fill={c.skin} />

      {/* Weapon Held Leftward */}
      {isGunner ? (
        <g>
          {/* Sniper Rifle / Rail Cannon pointing LEFT */}
          <rect x="1" y="15" width="11" height="3" fill="#334155" />
          <rect x="0" y="16" width="5" height="1" fill={c.trim} />
          <rect x="5" y="13" width="4" height="2" fill="#64748B" />
          <rect x="8" y="18" width="2" height="3" fill="#0F172A" />
        </g>
      ) : isTank ? (
        <g>
          {/* Heavy Tower Shield + Mace */}
          <rect x="4" y="12" width="6" height="11" fill={c.trim} />
          <rect x="5" y="13" width="4" height="9" fill={c.coat} />
          <rect x="6" y="16" width="2" height="3" fill="#FACC15" />
        </g>
      ) : isBoss ? (
        <g>
          {/* Giant Boss Scythe / Greatsword */}
          <rect x="5" y="5" width="2" height="21" fill="#475569" />
          <rect x="1" y="3" width="8" height="3" fill={c.trim} />
          <rect x="0" y="6" width="3" height="3" fill="#EF4444" />
        </g>
      ) : (
        <g>
          {/* Glowing Anime Katana */}
          <rect x="4" y="6" width="2" height="12" fill="#E2E8F0" />
          <rect x="5" y="7" width="1" height="10" fill={c.trim} />
          <rect x="3" y="17" width="5" height="1" fill="#F59E0B" />
        </g>
      )}
    </svg>
  );
});

interface PetPixelSpriteProps {
  species: PetSpecies;
  primaryColor: string;
  secondaryColor: string;
  shiny?: boolean;
  evolutionStage?: 1 | 2 | 3;
  size?: number;
  className?: string;
}

export const PetPixelSprite: React.FC<PetPixelSpriteProps> = React.memo(({
  species,
  primaryColor,
  secondaryColor,
  shiny = false,
  evolutionStage = 1,
  size = 48,
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 18 18"
      shapeRendering="crispEdges"
      className={`pixelated select-none ${className}`}
      aria-hidden="true"
    >
      <ellipse cx="9" cy="16.5" rx="5.5" ry="1" fill="#000000" opacity="0.45" />
      {(shiny || evolutionStage >= 2) && (
        <>
          <rect x="1" y="2" width="1" height="1" fill="#FDE047" />
          <rect x="15" y="3" width="1" height="1" fill="#38BDF8" />
          <rect x="2" y="14" width="1" height="1" fill="#EC4899" />
          <rect x="15" y="13" width="1" height="1" fill="#4ADE80" />
        </>
      )}
      {evolutionStage === 3 && (
        <>
          <rect x="6" y="1" width="6" height="1" fill="#FACC15" />
          <rect x="6" y="0" width="1" height="1" fill="#FEF08A" />
          <rect x="9" y="0" width="1" height="1" fill="#FEF08A" />
          <rect x="11" y="0" width="1" height="1" fill="#FEF08A" />
        </>
      )}
      {species === 'saitama' ? (
        <>
          {/* Mini Saitama Pet with white cape, bald shiny head, yellow suit & red punch gloves */}
          <rect x="3" y="8" width="12" height="6" fill="#E2E8F0" />
          <rect x="5" y="3" width="8" height="6" fill={OUTLINE} />
          <rect x="6" y="4" width="6" height="4" fill="#F4CEB0" />
          <rect x="7" y="4" width="2" height="1" fill="#FFFFFF" />
          <rect x="7" y="6" width="1" height="1" fill="#0F172A" />
          <rect x="10" y="6" width="1" height="1" fill="#0F172A" />
          <rect x="5" y="9" width="8" height="5" fill={OUTLINE} />
          <rect x="6" y="9" width="6" height="4" fill={primaryColor} />
          <rect x="8" y="9" width="2" height="1" fill="#F8FAFC" />
          <rect x="3" y="10" width="2" height="2" fill={secondaryColor} />
          <rect x="13" y="10" width="2" height="2" fill={secondaryColor} />
          <rect x="6" y="14" width="2" height="2" fill={secondaryColor} />
          <rect x="10" y="14" width="2" height="2" fill={secondaryColor} />
        </>
      ) : (
        <>
          {(species === 'fox' || species === 'cat' || species === 'tanuki' || species === 'wolf' || species === 'tiger') && (
            <>
              <rect x="5" y="4" width="2" height="2" fill={primaryColor} />
              <rect x="11" y="4" width="2" height="2" fill={primaryColor} />
              <rect x="2" y="10" width="3" height="3" fill={secondaryColor} />
              {species === 'fox' && <rect x="1" y="8" width="2" height="3" fill={secondaryColor} />}
              {species === 'wolf' && <rect x="5" y="3" width="1" height="1" fill={secondaryColor} />}
              {species === 'wolf' && <rect x="12" y="3" width="1" height="1" fill={secondaryColor} />}
              {species === 'tanuki' && <rect x="6" y="7" width="2" height="2" fill={secondaryColor} />}
              {species === 'tanuki' && <rect x="10" y="7" width="2" height="2" fill={secondaryColor} />}
              {species === 'tiger' && <rect x="7" y="7" width="1" height="2" fill={secondaryColor} />}
              {species === 'tiger' && <rect x="10" y="7" width="1" height="2" fill={secondaryColor} />}
            </>
          )}
          {(species === 'dragon' || species === 'ox' || species === 'tentails') && (
            <>
              <rect x="4" y="3" width="2" height="3" fill={secondaryColor} />
              <rect x="12" y="3" width="2" height="3" fill={secondaryColor} />
              <rect x="1" y="8" width="4" height="2" fill={primaryColor} />
              {species === 'tentails' && <rect x="13" y="8" width="4" height="2" fill={secondaryColor} />}
            </>
          )}
          {(species === 'seraph' || species === 'phoenix' || species === 'griffin' || species === 'crow' || species === 'owl') && (
            <>
              <rect x="2" y="7" width="3" height="4" fill={secondaryColor} />
              <rect x="13" y="7" width="3" height="4" fill={secondaryColor} />
              <rect x="8" y="4" width="2" height="2" fill={secondaryColor} />
              {species === 'seraph' && <rect x="6" y="2" width="6" height="1" fill="#FEF08A" />}
              {species === 'seraph' && <rect x="1" y="6" width="3" height="3" fill="#FFFFFF" />}
              {species === 'seraph' && <rect x="14" y="6" width="3" height="3" fill="#FFFFFF" />}
            </>
          )}
          {species === 'leviathan' && (
            <>
              <rect x="2" y="7" width="3" height="4" fill={secondaryColor} />
              <rect x="13" y="7" width="3" height="4" fill={secondaryColor} />
              <rect x="7" y="3" width="4" height="3" fill={secondaryColor} />
              <rect x="1" y="10" width="3" height="2" fill={primaryColor} />
            </>
          )}
          {species === 'cursed' && (
            <>
              <rect x="4" y="3" width="2" height="3" fill={secondaryColor} />
              <rect x="12" y="3" width="2" height="3" fill={secondaryColor} />
              <rect x="3" y="9" width="2" height="4" fill={secondaryColor} />
              <rect x="13" y="9" width="2" height="4" fill={secondaryColor} />
            </>
          )}
          {(species === 'horse' || species === 'beetle') && (
            <>
              <rect x="7" y="3" width="2" height="3" fill={secondaryColor} />
              <rect x="10" y="4" width="2" height="2" fill={secondaryColor} />
              <rect x="2" y="9" width="3" height="3" fill={secondaryColor} />
            </>
          )}
          {(species === 'ape' || species === 'monkey') && (
            <>
              <rect x="3" y="7" width="2" height="2" fill={secondaryColor} />
              <rect x="13" y="7" width="2" height="2" fill={secondaryColor} />
              <rect x="1" y="10" width="4" height="2" fill={primaryColor} />
            </>
          )}
          {(species === 'turtle' || species === 'toad' || species === 'slug') && (
            <>
              <rect x="4" y="6" width="10" height="3" fill={secondaryColor} />
              <rect x="6" y="4" width="6" height="2" fill={primaryColor} />
            </>
          )}
          {species === 'duck' && (
            <>
              <rect x="11" y="9" width="3" height="2" fill="#F97316" />
              <rect x="3" y="8" width="2" height="3" fill={secondaryColor} />
            </>
          )}
          {species === 'panda' && (
            <>
              <rect x="4" y="4" width="3" height="3" fill="#0F172A" />
              <rect x="11" y="4" width="3" height="3" fill="#0F172A" />
            </>
          )}
          {species === 'koi' && (
            <>
              <rect x="2" y="8" width="3" height="3" fill={secondaryColor} />
              <rect x="8" y="4" width="3" height="2" fill={secondaryColor} />
            </>
          )}
          {species === 'slime' && (
            <>
              <rect x="6" y="4" width="6" height="2" fill={secondaryColor} />
              <rect x="8" y="3" width="2" height="1" fill="#FFFFFF" />
            </>
          )}
          {species === 'wheel' && (
            <>
              <rect x="6" y="2" width="6" height="2" fill={secondaryColor} />
              <rect x="5" y="3" width="1" height="1" fill={secondaryColor} />
              <rect x="12" y="3" width="1" height="1" fill={secondaryColor} />
            </>
          )}
          <rect x="5" y="6" width="8" height="7" fill={OUTLINE} />
          <rect x="6" y="7" width="6" height="5" fill={primaryColor} />
          <rect x="7" y="10" width="4" height="2" fill={secondaryColor} />
          <rect x="8" y="8" width="1" height="1" fill="#FFFFFF" />
          <rect x="11" y="8" width="1" height="1" fill="#FFFFFF" />
          <rect x="6" y="13" width="2" height="2" fill={secondaryColor} />
          <rect x="10" y="13" width="2" height="2" fill={secondaryColor} />
        </>
      )}
    </svg>
  );
});

const ITEM_PIXEL_CACHE = new Map<string, string>();
const SYMBOL_PIXEL_CACHE = new Map<string, string>();

export type PixelItemKind =
  | 'sword'
  | 'armor'
  | 'crest'
  | 'divine_symbol'
  | 'luck'
  | 'slot'
  | 'gems'
  | 'gold'
  | 'tickets'
  | 'egg'
  | 'beast_egg'
  | 'evo_stone'
  | 'ore'
  | 'xp_scroll'
  | 'medals'
  | 'event_star';

const RARITY_SYMBOL_PALETTE: Record<Rarity, { primary: string; secondary: string; bg: string }> = {
  Uncommon: { primary: '#34D399', secondary: '#A7F3D0', bg: '#064E3B' },
  Rare: { primary: '#38BDF8', secondary: '#E0F2FE', bg: '#0C4A6E' },
  Epic: { primary: '#A855F7', secondary: '#F3E8FF', bg: '#3B0764' },
  Legendary: { primary: '#F59E0B', secondary: '#FEF08A', bg: '#451A03' },
  Mythic: { primary: '#F43F5E', secondary: '#FECDD3', bg: '#4C0519' },
  Secret: { primary: '#22D3EE', secondary: '#CFFAFE', bg: '#083344' },
  Divine: { primary: '#FDE047', secondary: '#FFFFFF', bg: '#422006' },
  God: { primary: '#38BDF8', secondary: '#EC4899', bg: '#130F26' },
};

export function buildRaritySymbolDataUrl(rarity: Rarity): string {
  const cached = SYMBOL_PIXEL_CACHE.get(rarity);
  if (cached) return cached;
  const pal = RARITY_SYMBOL_PALETTE[rarity];
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 18 18" shape-rendering="crispEdges">`;
  svg += `<rect width="18" height="18" fill="${pal.bg}"/>`;
  svg += `<rect x="1" y="1" width="16" height="16" fill="none" stroke="${pal.primary}" stroke-width="1"/>`;

  if (rarity === 'God') {
    // 1★ DEUS (250★) Prismatic Rainbow God Crown
    svg += `<rect x="2" y="5" width="3" height="2" fill="#EC4899"/>`;
    svg += `<rect x="13" y="5" width="3" height="2" fill="#38BDF8"/>`;
    svg += `<rect x="1" y="7" width="3" height="2" fill="#FACC15"/>`;
    svg += `<rect x="14" y="7" width="3" height="2" fill="#4ADE80"/>`;
    svg += `<rect x="5" y="3" width="2" height="3" fill="#EC4899"/>`;
    svg += `<rect x="8" y="2" width="2" height="4" fill="#FACC15"/>`;
    svg += `<rect x="11" y="3" width="2" height="3" fill="#38BDF8"/>`;
    svg += `<rect x="5" y="6" width="8" height="7" fill="#6366F1"/>`;
    svg += `<rect x="6" y="7" width="6" height="5" fill="#22C55E"/>`;
    svg += `<rect x="7" y="8" width="4" height="3" fill="#FACC15"/>`;
    svg += `<rect x="8" y="8" width="2" height="2" fill="#FFFFFF"/>`;
    svg += `<rect x="6" y="14" width="6" height="1" fill="#EC4899"/>`;
  } else if (rarity === 'Divine') {
    // Winged Divine Star Medallion
    svg += `<rect x="2" y="6" width="3" height="2" fill="${pal.secondary}"/>`;
    svg += `<rect x="13" y="6" width="3" height="2" fill="${pal.secondary}"/>`;
    svg += `<rect x="1" y="8" width="3" height="2" fill="${pal.primary}"/>`;
    svg += `<rect x="14" y="8" width="3" height="2" fill="${pal.primary}"/>`;
    svg += `<rect x="8" y="2" width="2" height="14" fill="${pal.primary}"/>`;
    svg += `<rect x="4" y="8" width="10" height="2" fill="${pal.primary}"/>`;
    svg += `<rect x="6" y="6" width="6" height="6" fill="${pal.secondary}"/>`;
    svg += `<rect x="7" y="7" width="4" height="4" fill="${pal.primary}"/>`;
    svg += `<rect x="8" y="8" width="2" height="2" fill="#FFFFFF"/>`;
  } else if (rarity === 'Secret') {
    svg += `<rect x="5" y="4" width="8" height="10" fill="${pal.primary}"/>`;
    svg += `<rect x="7" y="6" width="4" height="6" fill="${pal.secondary}"/>`;
    svg += `<rect x="8" y="8" width="2" height="2" fill="#083344"/>`;
  } else {
    svg += `<rect x="8" y="3" width="2" height="12" fill="${pal.primary}"/>`;
    svg += `<rect x="5" y="6" width="8" height="6" fill="${pal.primary}"/>`;
    svg += `<rect x="7" y="7" width="4" height="4" fill="${pal.secondary}"/>`;
  }

  svg += `</svg>`;
  const url = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  SYMBOL_PIXEL_CACHE.set(rarity, url);
  return url;
}

export const RaritySymbolArt: React.FC<{
  rarity: Rarity;
  size?: number;
  imageUrl?: string;
  className?: string;
}> = React.memo(({ rarity, size = 22, imageUrl, className = '' }) => {
  const [failed, setFailed] = useState(false);
  const fallbackUrl = useMemo(() => buildRaritySymbolDataUrl(rarity), [rarity]);
  const src = imageUrl && !failed ? imageUrl : fallbackUrl;
  return (
    <img
      src={src}
      alt={`Símbolo ${rarity}`}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => {
        if (!failed) setFailed(true);
      }}
      className={`pixelated object-cover rounded-sm shrink-0 ${className}`}
      style={{ width: size, height: size }}
    />
  );
});

export function buildPixelItemDataUrl(kind: PixelItemKind, rarity: Rarity = 'Epic'): string {
  const key = `${kind}:${rarity}`;
  const cached = ITEM_PIXEL_CACHE.get(key);
  if (cached) return cached;

  const pal = RARITY_SYMBOL_PALETTE[rarity];
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" shape-rendering="crispEdges">`;
  svg += `<rect width="24" height="24" fill="${pal.bg}"/>`;
  svg += `<rect x="1" y="1" width="22" height="22" fill="#0B0F1A"/>`;
  svg += `<rect x="2" y="2" width="20" height="20" fill="${pal.bg}" opacity="0.6"/>`;

  if (kind === 'sword') {
    svg += `<rect x="17" y="3" width="3" height="3" fill="${pal.secondary}"/>`;
    svg += `<rect x="15" y="5" width="3" height="3" fill="${pal.primary}"/>`;
    svg += `<rect x="13" y="7" width="3" height="3" fill="${pal.secondary}"/>`;
    svg += `<rect x="11" y="9" width="3" height="3" fill="${pal.primary}"/>`;
    svg += `<rect x="9" y="11" width="3" height="3" fill="${pal.secondary}"/>`;
    svg += `<rect x="6" y="13" width="5" height="2" fill="#FACC15"/>`;
    svg += `<rect x="5" y="15" width="3" height="3" fill="#78350F"/>`;
    svg += `<rect x="4" y="17" width="2" height="2" fill="#FACC15"/>`;
  } else if (kind === 'armor') {
    svg += `<rect x="6" y="4" width="12" height="15" fill="#090D16"/>`;
    svg += `<rect x="7" y="5" width="10" height="13" fill="${pal.primary}"/>`;
    svg += `<rect x="9" y="7" width="6" height="8" fill="${pal.secondary}"/>`;
    svg += `<rect x="10" y="9" width="4" height="4" fill="#FACC15"/>`;
    svg += `<rect x="5" y="6" width="3" height="5" fill="${pal.secondary}"/>`;
    svg += `<rect x="16" y="6" width="3" height="5" fill="${pal.secondary}"/>`;
  } else if (kind === 'divine_symbol' || kind === 'crest') {
    svg += `<rect x="4" y="8" width="3" height="4" fill="${pal.secondary}"/>`;
    svg += `<rect x="17" y="8" width="3" height="4" fill="${pal.secondary}"/>`;
    svg += `<rect x="7" y="5" width="10" height="14" fill="#090D16"/>`;
    svg += `<rect x="8" y="6" width="8" height="12" fill="${pal.primary}"/>`;
    svg += `<rect x="10" y="8" width="4" height="8" fill="${pal.secondary}"/>`;
    svg += `<rect x="11" y="10" width="2" height="4" fill="#FFFFFF"/>`;
  } else if (kind === 'luck') {
    // 4-leaf pixel clover
    svg += `<rect x="7" y="5" width="4" height="4" fill="#4ADE80"/>`;
    svg += `<rect x="13" y="5" width="4" height="4" fill="#22C55E"/>`;
    svg += `<rect x="7" y="11" width="4" height="4" fill="#22C55E"/>`;
    svg += `<rect x="13" y="11" width="4" height="4" fill="#4ADE80"/>`;
    svg += `<rect x="10" y="9" width="4" height="4" fill="#BEF264"/>`;
    svg += `<rect x="11" y="14" width="2" height="6" fill="#15803D"/>`;
  } else if (kind === 'slot') {
    svg += `<rect x="5" y="6" width="14" height="12" fill="#F59E0B"/>`;
    svg += `<rect x="7" y="8" width="10" height="8" fill="#1E1B4B"/>`;
    svg += `<rect x="11" y="9" width="2" height="6" fill="#FACC15"/>`;
    svg += `<rect x="9" y="11" width="6" height="2" fill="#FACC15"/>`;
  } else if (kind === 'tickets') {
    svg += `<rect x="4" y="7" width="16" height="10" fill="#F59E0B"/>`;
    svg += `<rect x="6" y="9" width="12" height="6" fill="#FEF08A"/>`;
    svg += `<rect x="10" y="10" width="4" height="4" fill="#DC2626"/>`;
    svg += `<rect x="3" y="10" width="2" height="4" fill="#090D16"/>`;
    svg += `<rect x="19" y="10" width="2" height="4" fill="#090D16"/>`;
  } else if (kind === 'egg' || kind === 'beast_egg') {
    const eggMain = kind === 'beast_egg' ? '#EA580C' : '#34D399';
    const eggSpot = kind === 'beast_egg' ? '#FACC15' : '#E0F2FE';
    svg += `<rect x="8" y="4" width="8" height="16" fill="#090D16"/>`;
    svg += `<rect x="6" y="8" width="12" height="10" fill="#090D16"/>`;
    svg += `<rect x="9" y="5" width="6" height="14" fill="${eggMain}"/>`;
    svg += `<rect x="7" y="9" width="10" height="8" fill="${eggMain}"/>`;
    svg += `<rect x="10" y="9" width="2" height="2" fill="${eggSpot}"/>`;
    svg += `<rect x="13" y="13" width="2" height="2" fill="${eggSpot}"/>`;
  } else if (kind === 'evo_stone') {
    svg += `<rect x="7" y="5" width="10" height="14" fill="#0891B2"/>`;
    svg += `<rect x="9" y="7" width="6" height="10" fill="#22D3EE"/>`;
    svg += `<rect x="10" y="9" width="4" height="4" fill="#FFFFFF"/>`;
  } else if (kind === 'gold') {
    svg += `<rect x="5" y="10" width="14" height="9" fill="#B45309"/>`;
    svg += `<rect x="6" y="7" width="12" height="4" fill="#F59E0B"/>`;
    svg += `<rect x="8" y="10" width="8" height="3" fill="#FEF08A"/>`;
    svg += `<rect x="11" y="12" width="2" height="3" fill="#FFFFFF"/>`;
  } else if (kind === 'medals') {
    svg += `<rect x="9" y="3" width="6" height="5" fill="#DC2626"/>`;
    svg += `<rect x="7" y="8" width="10" height="10" fill="#F59E0B"/>`;
    svg += `<rect x="9" y="10" width="6" height="6" fill="#FEF08A"/>`;
  } else if (kind === 'xp_scroll') {
    svg += `<rect x="6" y="5" width="12" height="14" fill="#E2E8F0"/>`;
    svg += `<rect x="5" y="4" width="14" height="2" fill="#92400E"/>`;
    svg += `<rect x="5" y="18" width="14" height="2" fill="#92400E"/>`;
    svg += `<rect x="9" y="9" width="6" height="2" fill="#38BDF8"/>`;
    svg += `<rect x="9" y="13" width="6" height="2" fill="#38BDF8"/>`;
  } else if (kind === 'event_star') {
    svg += `<rect x="10" y="3" width="4" height="18" fill="#F472B6"/>`;
    svg += `<rect x="4" y="9" width="16" height="6" fill="#FACC15"/>`;
    svg += `<rect x="8" y="7" width="8" height="10" fill="#FEF08A"/>`;
    svg += `<rect x="10" y="10" width="4" height="4" fill="#FFFFFF"/>`;
  } else if (kind === 'ore') {
    svg += `<rect x="6" y="7" width="12" height="11" fill="#475569"/>`;
    svg += `<rect x="8" y="9" width="4" height="4" fill="#F97316"/>`;
    svg += `<rect x="13" y="11" width="3" height="3" fill="#FACC15"/>`;
  } else {
    svg += `<rect x="8" y="4" width="8" height="16" fill="#0284C7"/>`;
    svg += `<rect x="6" y="8" width="12" height="8" fill="#38BDF8"/>`;
    svg += `<rect x="9" y="9" width="6" height="4" fill="#E0F2FE"/>`;
  }

  svg += `</svg>`;
  const url = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  ITEM_PIXEL_CACHE.set(key, url);
  return url;
}

export const PixelItemImage: React.FC<{
  kind: PixelItemKind;
  rarity?: Rarity;
  imageUrl?: string;
  alt: string;
  size?: number;
  className?: string;
}> = React.memo(({ kind, rarity = 'Epic', imageUrl, alt, size = 48, className = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const fallback = useMemo(() => buildPixelItemDataUrl(kind, rarity), [kind, rarity]);
  const src = imageUrl && !imgFailed ? imageUrl : fallback;

  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => {
        if (!imgFailed) setImgFailed(true);
      }}
      className={`pixelated object-cover rounded-sm border border-white/20 bg-[#090D16] shrink-0 ${className}`}
      style={{ width: size, height: size }}
    />
  );
});
