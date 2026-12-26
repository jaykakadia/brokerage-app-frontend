import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import api, { getWishlist, toggleWishlist, getApiErrorMessage, getListingStats } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { cardImageBackdrop, formatListingPrice, getFirstImageUrl } from '../utils/formatters';
import { getPrimaryBusinessCategory, getListingCity, isNewListing, publicListingTitle, getViewerStatusMeta } from '../utils/listingKind';
import { ALL_INDIAN_CITIES, POPULAR_BROWSE_CITIES, getCitySlug } from '../config/cities';
import { setSeo } from '../utils/seo';
import { getTypeHubBySlug, getTypeHubByType, typeHubParam, type TypeHubData, type TypeHubLink } from '../config/typeHubs';

// In-memory module cache for lazy-loaded cities
let cachedAllCities: string[] | null = null;
let allCitiesPromise: Promise<string[]> | null = null;

const loadAllCitiesData = async (): Promise<string[]> => {
  if (cachedAllCities) return cachedAllCities;
  if (allCitiesPromise) return allCitiesPromise;
  allCitiesPromise = (async () => {
    try {
      const mod = await import('../config/allCities.json');
      cachedAllCities = (mod.default || mod) as string[];
      return cachedAllCities;
    } catch {
      return [];
    } finally {
      allCitiesPromise = null;
    }
  })();
  return allCitiesPromise;
};
import { propTypeLabel } from './post-listing/propertyForm';
import { getListingUrl } from '../utils/url';
import type { Listing, ListingStatsResponse, NavigateFunction } from '../types';

export { formatListingPrice, getFirstImageUrl };


export interface AuthModalOptions {
  title?: string;
  subtitle?: string;
  icon?: string;
  onSuccess?: () => void;
}

export interface HomePageProps {
  activeCity?: string;
  activeLocality?: string;
  activeLocalitySearch?: string;
  /** Property-type hub in the URL, e.g. "plots" on /properties/palwal/plots. */
  activeTypeSlug?: string;
  onCitySelect?: (city: string) => void;
  onNavigate: NavigateFunction;
  onOpenAuth?: (options?: AuthModalOptions) => void;
}

/** Property type selected by the current URL: ?type=… or the hub segment of /properties/{city}/{type}. */
function typeFromLocation(): string {
  const sp = new URLSearchParams(window.location.search);
  const fromQuery = sp.get('type') || sp.get('propType');
  if (fromQuery) return fromQuery;
  const hubSlug = window.location.pathname.match(/^\/properties\/[^/]+\/([^/]+)\/?$/)?.[1];
  return getTypeHubBySlug(hubSlug)?.type || '';
}

interface PropertyTypeOption {
  value: string;
  label: string;
  icon: string;
}

interface BudgetPreset {
  label: string;
  min: string;
  max: string;
}

// Same types (values and labels) as "Select Property Type" in the Post Listing form.
const PROPERTY_TYPES: PropertyTypeOption[] = [
  { value: '', label: 'All Property Types', icon: 'fa-shapes' },
  { value: 'flat', label: 'Flat / Builder Floor', icon: 'fa-building' },
  { value: 'house', label: 'House / Villa', icon: 'fa-home' },
  { value: 'plot', label: 'Plot', icon: 'fa-vector-square' },
  { value: 'agriculture', label: 'Agriculture Land', icon: 'fa-seedling' },
  { value: 'industrial_land', label: 'Industrial Land', icon: 'fa-industry' },
  { value: 'r_zone_land', label: 'R - Zone Land', icon: 'fa-map' },
  { value: 'commercial', label: 'Commercial - Shop/ Showroom/ Warehouse', icon: 'fa-store' },
  { value: 'pg', label: 'PG/ Guest House', icon: 'fa-bed' }
];

const BUDGET_PRESETS: BudgetPreset[] = [
  { label: 'Under ₹20 Lakh', min: '0', max: '2000000' },
  { label: '₹20L - ₹50 Lakh', min: '2000000', max: '5000000' },
  { label: '₹50L - ₹1 Crore', min: '5000000', max: '10000000' },
  { label: '₹1 Cr - ₹2 Crore', min: '10000000', max: '20000000' },
  { label: '₹2 Cr - ₹5 Crore', min: '20000000', max: '50000000' },
  { label: '₹5 Cr - ₹10 Crore', min: '50000000', max: '100000000' },
  { label: '₹10 Cr - ₹20 Crore', min: '100000000', max: '200000000' },
  { label: '₹20 Cr - ₹50 Crore', min: '200000000', max: '500000000' },
  { label: '₹50 Cr - ₹100 Crore', min: '500000000', max: '1000000000' },
  { label: 'Above ₹100 Crore', min: '1000000000', max: '' }
];

export const DEFAULT_FEATURED_LISTINGS: Listing[] = [
  {
    id: 9001,
    title: 'Plot for Sale at RPS Society',
    location: 'RPS Society, Faridabad, Haryana',
    price: 7080000,
    owner_name: 'DP',
    owner_role: 'Owner',
    user_id: 1,
    status: 'approved',
    verified: 1,
    is_featured: true,
    created_at: new Date().toISOString(),
    images: [],
    form_data: { propType: 'Plot' }
  },
  {
    id: 9002,
    title: 'Plot for Sale at Tarang Residency – Sohna Road',
    location: 'Tarang Residency – Sohna Road, Faridabad, Haryana',
    price: 11000000,
    owner_name: 'DP',
    owner_role: 'Owner',
    user_id: 1,
    status: 'approved',
    verified: 1,
    is_featured: true,
    created_at: new Date().toISOString(),
    images: [],
    form_data: { propType: 'Plot' }
  },
  {
    id: 9003,
    title: 'Plot for Sale at Omaxe City Phase-I',
    location: 'Omaxe City Phase-I, Palwal, Haryana',
    price: 18800000,
    owner_name: 'Satyavir Singh',
    owner_role: 'Owner',
    user_id: 2,
    status: 'approved',
    verified: 1,
    is_featured: true,
    created_at: new Date().toISOString(),
    images: [],
    form_data: { propType: 'Plot' }
  },
  {
    id: 9004,
    title: 'Plot for Sale at Omaxe City Phase-I',
    location: 'Omaxe City Phase-I, Palwal, Haryana',
    price: 9750000,
    owner_name: 'Satyavir Singh',
    owner_role: 'Owner',
    user_id: 2,
    status: 'approved',
    verified: 1,
    is_featured: true,
    created_at: new Date().toISOString(),
    images: [],
    form_data: { propType: 'Plot' }
  }
];

const LISTINGS_PER_PAGE = 12;
// Featured cards visible at once on desktop (matches the Recent Listings row)

function getPaginationItems(current: number, total: number): Array<number | '...'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  if (current <= 4) {
    return [1, 2, 3, 4, 5, '...', total];
  }
  if (current >= total - 3) {
    return [1, '...', total - 4, total - 3, total - 2, total - 1, total];
  }
  return [1, '...', current - 1, current, current + 1, '...', total];
}

const HOMEPAGE_FAQS = [
  {
    q: 'How does TradeCall India ensure zero brokerage on property transactions?',
    a: 'TradeCall India directly connects verified property owners, buyers, and tenants without intermediaries. You get direct contact access to genuine owners and sellers without paying any brokerage or commission.'
  },
  {
    q: 'How are property listings verified on TradeCall India?',
    a: 'Every listing undergoes an initial verification process checking owner contact details, property specifics, and photos. Verified listings are marked with our verified badge after confirming details with the owner.'
  },
  {
    q: 'Can I list my property for free on TradeCall India?',
    a: 'Yes, genuine owners and individuals can post their property for sale or rent completely free of charge. You can list residential flats, houses, plots, agricultural land, or commercial properties.'
  },
  {
    q: 'What types of properties can I find in Palwal and NCR on TradeCall India?',
    a: 'You can find residential apartments, builder floors, independent houses, residential plots, commercial shops, office spaces, and agricultural or industrial land across Palwal, Faridabad, Gurugram, and neighboring NCR corridors.'
  },
  {
    q: 'How do I contact property owners or local businesses on TradeCall India?',
    a: 'Each property and business listing features direct call and WhatsApp buttons. Once you click to reveal contact details, you can speak or chat directly with the owner or business representative.'
  },
  {
    q: 'Where is TradeCall India located and how can I get support?',
    a: 'TradeCall India is based in Palwal, Haryana. For customer assistance, you can call or WhatsApp our support desk at +91 9992292828.'
  }
];

export default function HomePage({ activeCity, activeLocality, activeLocalitySearch, activeTypeSlug, onCitySelect, onNavigate, onOpenAuth }: HomePageProps) {
  const { user } = useAuth();
  const [listings, setListings] = useState<Listing[]>([]);
  const [totalListings, setTotalListings] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [featuredListings, setFeaturedListings] = useState<Listing[]>([]);
  const [featuredBusinesses, setFeaturedBusinesses] = useState<Listing[]>([]);
  const [stats, setStats] = useState<ListingStatsResponse | null>(null);
  const [wishlistIds, setWishlistIds] = useState<Set<number>>(new Set());
  const [carouselIndex, setCarouselIndex] = useState<number>(0);
  const [withTransition, setWithTransition] = useState<boolean>(true);
  const [isCarouselHovered, setIsCarouselHovered] = useState<boolean>(false);
  const touchStartX = useRef<number | null>(null);
  const [bizCarouselIndex, setBizCarouselIndex] = useState<number>(0);
  const [bizWithTransition, setBizWithTransition] = useState<boolean>(true);
  const [isBizCarouselHovered, setIsBizCarouselHovered] = useState<boolean>(false);
  const bizTouchStartX = useRef<number | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(null);

  const newListingsCount = useMemo(() => listings.filter(isNewListing).length, [listings]);

  // Load wishlist IDs when authenticated
  useEffect(() => {
    if (user) {
      getWishlist(true)
        .then((res) => {
          const arr = res.data?.data;
          if (Array.isArray(arr)) {
            setWishlistIds(new Set(arr));
          }
        })
        .catch((err: unknown) => {
          console.error('Failed to load wishlist IDs', err);
        });
    } else {
      setWishlistIds(new Set());
    }
  }, [user]);

  const handleToggleWishlist = async (e: React.MouseEvent, listingId: number): Promise<void> => {
    e.stopPropagation();
    if (!user) {
      if (onOpenAuth) {
        onOpenAuth({
          title: 'Sign In to Save Properties',
          subtitle: 'Please sign in or create an account to save properties to your wishlist.',
          icon: 'fa-heart',
          onSuccess: async () => {
            try {
              const res = await toggleWishlist(listingId);
              const action = res.data?.action;
              setWishlistIds((prev) => {
                const next = new Set(prev);
                if (action === 'added') next.add(listingId);
                else next.delete(listingId);
                return next;
              });
            } catch (err: unknown) {
              console.error('Failed to save to wishlist after sign-in:', err);
            }
          }
        });
      } else {
        alert('Please sign in to save properties to your wishlist.');
      }
      return;
    }
    try {
      const res = await toggleWishlist(listingId);
      const action = res.data?.action;
      setWishlistIds((prev) => {
        const next = new Set(prev);
        if (action === 'added') next.add(listingId);
        else next.delete(listingId);
        return next;
      });
    } catch (err: unknown) {
      console.error('Failed to toggle wishlist:', err);
    }
  };

  // Read initial filter values from URL search params (if present) to support shared links
  const initialUrlParams = useMemo(() => new URLSearchParams(window.location.search), []);
  const initialCity = initialUrlParams.get('city') || activeCity || '';
  const initialType = useMemo(() => typeFromLocation(), []);
  const initialMinPrice = initialUrlParams.get('minPrice') || '';
  const initialMaxPrice = initialUrlParams.get('maxPrice') || '';
  const initialKeyword = initialUrlParams.get('q') || initialUrlParams.get('keyword') || '';
  const initialTabParam = initialUrlParams.get('tab');
  const initialTab: 'all' | 'sale' | 'rent' | 'buy' | 'verified' = (
    initialTabParam && ['all', 'sale', 'rent', 'buy', 'verified'].includes(initialTabParam)
      ? (initialTabParam as 'all' | 'sale' | 'rent' | 'buy' | 'verified')
      : 'all'
  );
  const initialRoleParam = initialUrlParams.get('role');
  const initialOwnerRole: 'all' | 'Owner' | 'Agent' | 'Builder' = (
    initialRoleParam && ['Owner', 'Agent', 'Builder'].includes(initialRoleParam)
      ? (initialRoleParam as 'Owner' | 'Agent' | 'Builder')
      : 'all'
  );
  const initialNewOnly = initialUrlParams.get('new') === '1' || initialUrlParams.get('new') === 'true';
  const initialPage = Math.max(1, parseInt(initialUrlParams.get('page') || '1', 10) || 1);

  // Search & filter state
  const [heroCity, setHeroCity] = useState(initialCity);
  const [cityInput, setCityInput] = useState(initialCity);
  const [showCitySuggestions, setShowCitySuggestions] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const cityWrapperRef = useRef<HTMLDivElement>(null);

  const [heroType, setHeroType] = useState(initialType);
  const [typeInput, setTypeInput] = useState(() => {
    if (!initialType) return '';
    const found = PROPERTY_TYPES.find((t) => t.value === initialType);
    return found ? found.label : initialType;
  });
  const [showTypeSuggestions, setShowTypeSuggestions] = useState(false);
  const [typeHighlightedIndex, setTypeHighlightedIndex] = useState(-1);
  const typeWrapperRef = useRef<HTMLDivElement>(null);

  const [showBudgetDropdown, setShowBudgetDropdown] = useState(false);
  const budgetWrapperRef = useRef<HTMLDivElement>(null);

  const [heroKeyword, setHeroKeyword] = useState(() => initialKeyword || activeLocalitySearch || activeLocality || '');
  const [activeCategoryTab, setActiveCategoryTab] = useState<'all' | 'sale' | 'rent' | 'buy' | 'verified'>(initialTab);
  const [ownerRoleFilter, setOwnerRoleFilter] = useState<'all' | 'Owner' | 'Agent' | 'Builder'>(initialOwnerRole);
  const [budgetMin, setBudgetMin] = useState(initialMinPrice);
  const [budgetMax, setBudgetMax] = useState(initialMaxPrice);
  const [selectedCities, setSelectedCities] = useState<string[]>(initialCity ? [initialCity] : []);
  const [viewType, setViewType] = useState<'grid' | 'list'>('grid');
  const [newOnly, setNewOnly] = useState(initialNewOnly);
  const [showCitiesPanel, setShowCitiesPanel] = useState(false);
  const [currentPage, setCurrentPage] = useState(initialPage);
  const isInitialFilterMount = useRef(true);
  const [copiedFilters, setCopiedFilters] = useState(false);
  // Set when the user explicitly picks the "All …" / "Any …" option, so the box shows it instead of the placeholder
  const [allCitiesPicked, setAllCitiesPicked] = useState(false);
  const [allTypesPicked, setAllTypesPicked] = useState(false);
  const [anyBudgetPicked, setAnyBudgetPicked] = useState(false);
  const citiesPanelRef = useRef<HTMLDivElement>(null);

  // Keep URL query params synchronized with active filters (for sharing & bookmarking)
  useEffect(() => {
    const params = new URLSearchParams();
    const pathname = window.location.pathname;
    const isHindiPath = pathname.startsWith('/hi/properties/');
    const isPropertiesPath = pathname.startsWith('/properties/') || isHindiPath;
    const defaultLocalityKeyword = (activeLocalitySearch || activeLocality || '').trim();
    // City hubs (/properties/{city}, /hi/properties/{city}) and sub-locality hubs (/{city}/{locality})
    // already encode the city (and default locality) in the path, so avoid polluting them with ?city=&q=.
    const cityInPath = !!activeCity && heroCity === activeCity && (isPropertiesPath || !!activeLocality);
    const hubInPath = !!activeCity && !activeLocality && isPropertiesPath && !isHindiPath
      ? getTypeHubByType(heroType)
      : undefined;
    if (heroCity && !cityInPath) params.set('city', heroCity);
    if (heroType && !hubInPath) params.set('type', heroType);
    if (budgetMin) params.set('minPrice', budgetMin);
    if (budgetMax) params.set('maxPrice', budgetMax);
    const trimmedKeyword = heroKeyword.trim();
    const isDefaultLocalityQuery = !!activeLocality && trimmedKeyword.toLowerCase() === defaultLocalityKeyword.toLowerCase();
    if (trimmedKeyword && !isDefaultLocalityQuery) params.set('q', trimmedKeyword);
    if (activeCategoryTab !== 'all') params.set('tab', activeCategoryTab);
    if (ownerRoleFilter !== 'all') params.set('role', ownerRoleFilter);
    if (newOnly) params.set('new', '1');
    if (currentPage > 1) params.set('page', String(currentPage));

    const searchStr = params.toString();
    const basePath = cityInPath && !activeLocality
      ? `${isHindiPath ? '/hi/properties' : '/properties'}/${getCitySlug(activeCity || '')}${hubInPath ? `/${hubInPath.slug}` : ''}`
      : pathname;
    const newPathAndSearch = searchStr ? `${basePath}?${searchStr}` : basePath;
    const currentPathAndSearch = `${pathname}${window.location.search}`;

    if (newPathAndSearch !== currentPathAndSearch) {
      window.history.replaceState(null, '', newPathAndSearch);
    }
  }, [heroCity, heroType, budgetMin, budgetMax, heroKeyword, activeCategoryTab, ownerRoleFilter, newOnly, currentPage, activeCity, activeLocality, activeLocalitySearch]);

  // Support browser Back/Forward buttons updating filters & page
  useEffect(() => {
    const handlePopState = () => {
      const sp = new URLSearchParams(window.location.search);
      const c = sp.get('city') || activeCity || '';
      const t = typeFromLocation();
      const minP = sp.get('minPrice') || '';
      const maxP = sp.get('maxPrice') || '';
      const q = sp.get('q') || sp.get('keyword') || '';
      const tabParam = sp.get('tab');
      const tab: 'all' | 'sale' | 'rent' | 'buy' | 'verified' = (
        tabParam && ['all', 'sale', 'rent', 'buy', 'verified'].includes(tabParam)
          ? (tabParam as 'all' | 'sale' | 'rent' | 'buy' | 'verified')
          : 'all'
      );
      const roleParam = sp.get('role');
      const r: 'all' | 'Owner' | 'Agent' | 'Builder' = (
        roleParam && ['Owner', 'Agent', 'Builder'].includes(roleParam)
          ? (roleParam as 'Owner' | 'Agent' | 'Builder')
          : 'all'
      );
      const nOnly = sp.get('new') === '1' || sp.get('new') === 'true';
      const p = Math.max(1, parseInt(sp.get('page') || '1', 10) || 1);

      setHeroCity(c);
      setSelectedCities(c ? [c] : []);
      setHeroType(t);
      const foundType = PROPERTY_TYPES.find((item) => item.value === t);
      setTypeInput(foundType ? foundType.label : t);
      setBudgetMin(minP);
      setBudgetMax(maxP);
      setHeroKeyword(q);
      setActiveCategoryTab(tab);
      setOwnerRoleFilter(r);
      setNewOnly(nOnly);
      setCurrentPage(p);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [activeCity]);

  // Featured Listings are hidden while the user is filtering or searching
  const hasActiveFilters = !!(heroCity || heroType || budgetMin || budgetMax || heroKeyword.trim()
    || selectedCities.length > 0 || newOnly || activeCategoryTab !== 'all' || ownerRoleFilter !== 'all');



  // Sync cityInput when heroCity changes (from pills or resets)
  useEffect(() => {
    setCityInput(heroCity || '');
  }, [heroCity]);

  // Sync typeInput when heroType changes
  useEffect(() => {
    if (!heroType) {
      setTypeInput('');
    } else {
      const found = PROPERTY_TYPES.find((t) => t.value === heroType);
      setTypeInput(found ? found.label : heroType);
    }
  }, [heroType]);

  // Sync heroCity with activeCity from Header (preserve reference when unchanged so initial ?page= isn't reset)
  useEffect(() => {
    if (activeCity) {
      setHeroCity((prev) => (prev === activeCity ? prev : activeCity));
      setSelectedCities((prev) => (prev.length === 1 && prev[0] === activeCity ? prev : [activeCity]));
    } else {
      setSelectedCities((prev) => (prev.length === 0 ? prev : []));
    }
  }, [activeCity]);

  // Navigating to or away from a property-type hub (link click, Back/Forward) selects that type
  const typeRouteSeen = useRef(false);
  useEffect(() => {
    if (!typeRouteSeen.current) {
      typeRouteSeen.current = true;
      return;
    }
    setHeroType(typeFromLocation());
    setCurrentPage(1);
  }, [activeTypeSlug, activeCity]);

  // The hub being viewed ("Plots in Palwal"), when the city page is filtered to a type that has one
  const typeHubDef = activeCity && !activeLocality && heroCity === activeCity ? getTypeHubByType(heroType) : undefined;
  const typeHubSlug = typeHubDef?.slug || '';
  // Robots tag the server sent for the URL the app loaded on; used until the hub's own data arrives
  const [serverNoindexAtLoad] = useState(
    () => document.querySelector('meta[name="robots"]')?.getAttribute('content')?.includes('noindex') ?? false
  );
  const [typeHubData, setTypeHubData] = useState<TypeHubData | null>(null);
  const [typeHubLinks, setTypeHubLinks] = useState<TypeHubLink[]>([]);

  useEffect(() => {
    api.get<{ status: string; data: TypeHubLink[] }>('/api/v1/listings/type-hubs')
      .then((res) => setTypeHubLinks(res.data.data || []))
      .catch(() => setTypeHubLinks([]));
  }, []);

  useEffect(() => {
    if (!typeHubSlug || !activeCity) {
      setTypeHubData(null);
      return;
    }
    let cancelled = false;
    api.get<{ status: string; data: TypeHubData }>(`/api/v1/listings/type-hubs/${getCitySlug(activeCity)}/${typeHubSlug}`)
      .then((res) => { if (!cancelled) setTypeHubData(res.data.data); })
      .catch(() => { if (!cancelled) setTypeHubData(null); });
    return () => { cancelled = true; };
  }, [typeHubSlug, activeCity]);

  /** Opens an internal hub link (a path like /properties/palwal/plots or /palwal/omaxe-city) without a page reload. */
  const openHubPath = (e: React.MouseEvent<HTMLAnchorElement>, path: string): void => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    e.preventDefault();
    const parts = path.replace(/^\/+/, '').split('/');
    if (parts[0] === 'properties' && parts.length === 3) {
      setHeroType(getTypeHubBySlug(parts[2])?.type || '');
      setCurrentPage(1);
      onNavigate('properties-city', typeHubParam(parts[1], parts[2]));
    } else if (parts[0] === 'properties') {
      setHeroType('');
      onNavigate('properties-city', parts[1]);
    } else {
      onNavigate('properties-city', parts.join('/'));
    }
  };

  const cityTypeHubs = useMemo(
    () => (activeCity ? typeHubLinks.filter((h) => h.city_slug === getCitySlug(activeCity)) : []),
    [typeHubLinks, activeCity]
  );

  const hubFaqs = typeHubDef && typeHubData && typeHubData.type_slug === typeHubDef.slug
    ? typeHubData.faqs.map((f) => ({ q: f.question, a: f.answer }))
    : null;

  // Sync heroKeyword when activeLocality changes
  useEffect(() => {
    if (activeLocalitySearch || activeLocality) {
      setHeroKeyword(activeLocalitySearch || activeLocality || '');
      setCurrentPage(1);
    } else if (activeCity && !initialKeyword) {
      setHeroKeyword('');
    }
  }, [activeLocality, activeLocalitySearch, activeCity]);

  // Click outside listener for suggestions dropdowns
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent): void => {
      const target = e.target instanceof Node ? e.target : null;
      if (target && cityWrapperRef.current && !cityWrapperRef.current.contains(target)) {
        setShowCitySuggestions(false);
      }
      if (target && typeWrapperRef.current && !typeWrapperRef.current.contains(target)) {
        setShowTypeSuggestions(false);
      }
      if (target && budgetWrapperRef.current && !budgetWrapperRef.current.contains(target)) {
        setShowBudgetDropdown(false);
      }
      if (target && citiesPanelRef.current && !citiesPanelRef.current.contains(target)) {
        setShowCitiesPanel(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Lazy-loaded cities state
  const [allCitiesList, setAllCitiesList] = useState<string[]>(() => cachedAllCities || []);
  const [citiesLoading, setCitiesLoading] = useState<boolean>(false);

  const ensureCitiesLoaded = useCallback(() => {
    if (cachedAllCities) {
      if (allCitiesList.length === 0) setAllCitiesList(cachedAllCities);
      return;
    }
    setCitiesLoading(true);
    loadAllCitiesData()
      .then((data) => {
        setAllCitiesList(data);
      })
      .catch(() => {})
      .finally(() => {
        setCitiesLoading(false);
      });
  }, [allCitiesList.length]);

  // Filter city suggestions based on user input - searches all 5,000+ Indian cities
  const citySuggestions = useMemo(() => {
    const q = cityInput.trim().toLowerCase();
    const sourceList = allCitiesList.length > 0 ? allCitiesList : POPULAR_BROWSE_CITIES.map((c) => c.name);
    if (!q) {
      return sourceList.slice(0, 100);
    }
    return sourceList.filter((name) => name.toLowerCase().includes(q)).slice(0, 100);
  }, [cityInput, allCitiesList]);

  const handleSelectCity = (city: string): void => {
    setAllCitiesPicked(city === 'All Cities');
    if (city === 'All Cities') {
      setCityInput('');
      setHeroCity('');
      setSelectedCities([]);
      if (onCitySelect) onCitySelect('');
    } else {
      setCityInput(city);
      setHeroCity(city);
      setSelectedCities([city]);
      if (onCitySelect) onCitySelect(city);
    }
    setShowCitySuggestions(false);
    setHighlightedIndex(-1);
  };

  const handleCityInputChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    ensureCitiesLoaded();
    const val = allCitiesPicked ? e.target.value.replace(/^All Cities/, '') : e.target.value;
    setAllCitiesPicked(false);
    setCityInput(val);
    setHeroCity(val.trim());
    if (!val.trim()) {
      setSelectedCities([]);
    } else {
      setSelectedCities([val.trim()]);
    }
    setShowCitySuggestions(true);
    setHighlightedIndex(-1);
  };

  const handleCityKeyDown = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (!showCitySuggestions) {
      if (e.key === 'ArrowDown') setShowCitySuggestions(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev < citySuggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : citySuggestions.length - 1));
    } else if (e.key === 'Enter') {
      if (highlightedIndex >= 0 && highlightedIndex < citySuggestions.length) {
        e.preventDefault();
        handleSelectCity(citySuggestions[highlightedIndex]);
      } else if (citySuggestions.length > 0) {
        const exact = citySuggestions.find((c) => c.toLowerCase() === cityInput.trim().toLowerCase());
        e.preventDefault();
        handleSelectCity(exact || citySuggestions[0]);
      } else {
        setShowCitySuggestions(false);
      }
    } else if (e.key === 'Escape') {
      setShowCitySuggestions(false);
    }
  };

  // Property type suggestions
  const typeSuggestions = useMemo(() => {
    const q = typeInput.trim().toLowerCase();
    const current = PROPERTY_TYPES.find((t) => t.value === heroType);
    if (!q || (current && q === current.label.toLowerCase())) {
      return PROPERTY_TYPES;
    }
    return PROPERTY_TYPES.filter(
      (t) => t.value !== '' && (t.label.toLowerCase().includes(q) || t.value.toLowerCase().includes(q))
    );
  }, [typeInput, heroType]);

  const handleSelectType = (typeObj: PropertyTypeOption | null): void => {
    setAllTypesPicked(!!typeObj && !typeObj.value);
    if (!typeObj || !typeObj.value) {
      setHeroType('');
      setTypeInput('');
    } else {
      setHeroType(typeObj.value);
      setTypeInput(typeObj.label);
    }
    setShowTypeSuggestions(false);
    setTypeHighlightedIndex(-1);
  };

  const handleTypeInputChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const val = allTypesPicked ? e.target.value.replace(/^All Property Types/, '') : e.target.value;
    setAllTypesPicked(false);
    setTypeInput(val);
    if (!val.trim()) {
      setHeroType('');
    }
    setShowTypeSuggestions(true);
    setTypeHighlightedIndex(-1);
  };

  const handleTypeKeyDown = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (!showTypeSuggestions) {
      if (e.key === 'ArrowDown') setShowTypeSuggestions(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setTypeHighlightedIndex((prev) => (prev < typeSuggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setTypeHighlightedIndex((prev) => (prev > 0 ? prev - 1 : typeSuggestions.length - 1));
    } else if (e.key === 'Enter') {
      if (typeHighlightedIndex >= 0 && typeHighlightedIndex < typeSuggestions.length) {
        e.preventDefault();
        handleSelectType(typeSuggestions[typeHighlightedIndex]);
      } else {
        setShowTypeSuggestions(false);
      }
    } else if (e.key === 'Escape') {
      setShowTypeSuggestions(false);
    }
  };

  const getBudgetLabel = (): string => {
    if (!budgetMin && !budgetMax) return '';
    const found = BUDGET_PRESETS.find((p) => p.min === budgetMin && p.max === budgetMax);
    if (found) return found.label;

    const fmt = (val: string): string => {
      const n = Number(val);
      if (isNaN(n) || n <= 0) return '';
      if (n >= 10000000) return `₹${(n / 10000000).toFixed(1).replace(/\.0$/, '')} Cr`;
      if (n >= 100000) return `₹${(n / 100000).toFixed(0)}L`;
      return `₹${n}`;
    };

    if (budgetMin && budgetMax) {
      if (Number(budgetMin) === 0) return `Under ${fmt(budgetMax)}`;
      return `${fmt(budgetMin)} - ${fmt(budgetMax)}`;
    }
    if (budgetMin) return `Above ${fmt(budgetMin)}`;
    if (budgetMax) return `Under ${fmt(budgetMax)}`;
    return '';
  };

  const handleSelectBudgetPreset = (preset: BudgetPreset): void => {
    setBudgetMin(preset.min);
    setBudgetMax(preset.max);
    setAnyBudgetPicked(false);
    setShowBudgetDropdown(false);
  };

  const handleClearBudget = (e: React.MouseEvent): void => {
    e.stopPropagation();
    setBudgetMin('');
    setBudgetMax('');
    setAnyBudgetPicked(false);
  };

  // Fetch approved listings from backend with server-side pagination & filters
  const fetchListings = useCallback(async (targetPage = currentPage): Promise<void> => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, any> = {
        status: 'approved',
        page: targetPage,
        limit: LISTINGS_PER_PAGE,
        kind: 'property'
      };

      if (heroCity) {
        params.city = heroCity;
      } else if (selectedCities.length > 0) {
        params.city = selectedCities.join(',');
      }

      if (heroKeyword.trim()) {
        params.search = heroKeyword.trim();
      }

      if (heroType) {
        params.prop_type = heroType;
      }

      if (activeCategoryTab === 'verified') {
        params.verified_only = true;
      } else if (activeCategoryTab !== 'all') {
        params.deal = activeCategoryTab;
      }

      if (budgetMin) {
        params.min_price = Number(budgetMin);
      }
      if (budgetMax) {
        params.max_price = Number(budgetMax);
      }

      if (newOnly) {
        params.new_only = true;
      }

      if (ownerRoleFilter !== 'all') {
        params.owner_role = ownerRoleFilter;
      }

      const res = await api.get<{ status: string; data: Listing[]; total?: number; total_pages?: number }>('/api/v1/listings', {
        params
      });
      if (res.data?.status === 'success' && Array.isArray(res.data?.data)) {
        setListings(res.data.data);
        const total = res.data.total ?? res.data.data.length;
        setTotalListings(total);
        setTotalPages(res.data.total_pages ?? Math.max(1, Math.ceil(total / LISTINGS_PER_PAGE)));
      } else {
        setListings([]);
        setTotalListings(0);
        setTotalPages(1);
      }
    } catch (err: unknown) {
      console.error('Error fetching listings:', err);
      setError(getApiErrorMessage(err, 'Unable to load listings right now. Please try again.'));
    } finally {
      setLoading(false);
    }
  }, [currentPage, heroCity, selectedCities, heroKeyword, heroType, activeCategoryTab, ownerRoleFilter, budgetMin, budgetMax, newOnly]);

  useEffect(() => {
    // 1. Featured properties for carousel (cached, fast)
    api.get<{ status: string; data: Listing[] }>('/api/v1/listings', {
      params: { status: 'approved', is_featured: true, limit: 12, kind: 'property' }
    }).then((res) => {
      if (res.data?.status === 'success' && Array.isArray(res.data.data)) {
        setFeaturedListings(res.data.data);
      }
    }).catch(() => {});

    // 2. Featured businesses for TC Favourite section (cached, fast)
    api.get<{ status: string; data: Listing[] }>('/api/v1/listings', {
      params: { status: 'approved', is_featured: true, limit: 20, kind: 'business' }
    }).then((res) => {
      if (res.data?.status === 'success' && Array.isArray(res.data.data)) {
        setFeaturedBusinesses(res.data.data);
      }
    }).catch(() => {});

    // 3. Overall site stats & city counts
    getListingStats()
      .then((res) => {
        if (res.data) setStats(res.data);
      })
      .catch((err: unknown) => {
        console.warn('Failed to load stats', err);
      });
  }, []);

  useEffect(() => {
    void fetchListings(currentPage);
  }, [fetchListings, currentPage]);

  // Cities with listing counts: from stats (accurate across whole DB) with fallback to current listings
  const cityCounts = useMemo(() => {
    if (stats?.city_counts && stats.city_counts.length > 0) {
      return stats.city_counts;
    }
    const byKey = new Map<string, { name: string; count: number }>();
    listings.forEach((item) => {
      const name = getListingCity(item);
      if (!name) return;
      const key = name.toLowerCase();
      const entry = byKey.get(key);
      if (entry) entry.count += 1;
      else byKey.set(key, { name, count: 1 });
    });
    return Array.from(byKey.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [stats?.city_counts, listings]);

  // Popular cities: list ONLY cities with at least 1 listing, sorted by listing count descending
  const sortedBrowseCities = useMemo(() => {
    if (cityCounts.length > 0) {
      const items: Array<{ name: string; slug: string; state: string; count: number }> = [];
      cityCounts.forEach((c) => {
        if (c.count <= 0) return;
        const slug = getCitySlug(c.name);
        if (!slug) return;
        const known = ALL_INDIAN_CITIES.find((ci) => ci.slug === slug);
        items.push({
          name: known?.name || c.name,
          slug,
          state: known?.state || '',
          count: c.count,
        });
      });
      return items.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
    }

    // Baseline fallback before listings load (only active cities)
    return [
      { name: 'Palwal', slug: 'palwal', state: 'Haryana', count: 80 },
      { name: 'Faridabad', slug: 'faridabad', state: 'Haryana', count: 18 },
      { name: 'Hodal', slug: 'hodal', state: 'Haryana', count: 10 },
      { name: 'Greater Noida', slug: 'greater-noida', state: 'Uttar Pradesh', count: 5 },
      { name: 'Bangalore', slug: 'bangalore', state: 'Karnataka', count: 2 },
      { name: 'Delhi NCR', slug: 'delhi-ncr', state: 'Delhi', count: 2 },
    ];
  }, [cityCounts]);

  // Price statistics and city FAQs for City Hub
  const cityPriceList = useMemo(() => {
    if (!activeCity) return [];
    return listings
      .filter((l) => l.location?.toLowerCase().includes(activeCity.toLowerCase()) && Number(l.price) > 0)
      .map((l) => Number(l.price))
      .sort((a, b) => a - b);
  }, [activeCity, listings]);

  const hasCityPriceGuide = cityPriceList.length >= 5;
  const minCityPrice = cityPriceList.length > 0 ? formatListingPrice(cityPriceList[0]) : '';
  const medCityPrice = cityPriceList.length > 0 ? formatListingPrice(cityPriceList[Math.floor(cityPriceList.length / 2)]) : '';
  const maxCityPrice = cityPriceList.length > 0 ? formatListingPrice(cityPriceList[cityPriceList.length - 1]) : '';

  const cityFaqs = useMemo(() => {
    if (!activeCity) return [];
    return [
      {
        q: `What are property prices like in ${activeCity} on TradeCall India?`,
        a: hasCityPriceGuide
          ? `In ${activeCity}, verified property listings currently range from ${minCityPrice} up to ${maxCityPrice}, with a median listing price around ${medCityPrice}.`
          : `Property prices in ${activeCity} vary across property types. Explore individual verified listings on TradeCall India for genuine direct owner pricing.`
      },
      {
        q: `Can I buy or rent property in ${activeCity} with zero brokerage?`,
        a: `Yes, all property listings in ${activeCity} on TradeCall India connect you directly with genuine owners and verified sellers with zero brokerage commission.`
      },
      {
        q: `Which are the most popular localities in ${activeCity}?`,
        a: `Explore verified listings across key residential sectors, colonies, and commercial markets in ${activeCity} on TradeCall India.`
      },
      {
        q: `How can I list my property in ${activeCity} for sale or rent?`,
        a: `Property owners can list free of charge in ${activeCity} on TradeCall India. Click 'Post Property', select ${activeCity}, and enter your property dimensions, photos, and contact info.`
      },
      {
        q: `How does TradeCall India verify listings in ${activeCity}?`,
        a: `TradeCall India verifies owner contact numbers and reviews property photos and descriptions to maintain genuine listings across ${activeCity}.`
      }
    ];
  }, [activeCity, hasCityPriceGuide, minCityPrice, maxCityPrice, medCityPrice]);

  // Ensure client-side setSeo is consistent with server: noindex for cities with 0 listings + FAQPage schema
  useEffect(() => {
    if (activeCity && typeHubDef) {
      // Property-type hub ("Plots in Palwal"): same title, description, canonical and FAQs as the server page
      const hubPath = `/properties/${getCitySlug(activeCity)}/${typeHubDef.slug}`;
      const otherFilters = !!(budgetMin || budgetMax || heroKeyword.trim() || newOnly || activeCategoryTab !== 'all');
      const pageSuffix = currentPage > 1 ? ` - Page ${currentPage}` : '';
      const ready = typeHubData && typeHubData.type_slug === typeHubDef.slug;
      setSeo({
        title: ready
          ? typeHubData.title.replace(' | TradeCall India', `${pageSuffix} | TradeCall India`)
          : `${typeHubDef.name} in ${activeCity}${pageSuffix}`,
        description: ready ? `${typeHubData.description}${pageSuffix}` : undefined,
        path: currentPage > 1 ? `${hubPath}?page=${currentPage}` : hubPath,
        noindex: otherFilters || (ready ? !typeHubData.indexable : serverNoindexAtLoad),
        jsonLd: ready
          ? {
              '@context': 'https://schema.org',
              '@type': 'FAQPage',
              mainEntity: typeHubData.faqs.map((f) => ({
                '@type': 'Question',
                name: f.question,
                acceptedAnswer: { '@type': 'Answer', text: f.answer }
              }))
            }
          : undefined
      });
      return;
    }
    if (activeCity && !loading) {
      if (window.location.pathname.startsWith('/hi/properties/')) return; // Preserve SSR Hindi SEO tags
      const slug = getCitySlug(activeCity);
      const variants = [
        activeCity.toLowerCase(),
        slug.toLowerCase(),
        ...(activeCity.toLowerCase() === 'bangalore' ? ['bengaluru'] : []),
        ...(activeCity.toLowerCase() === 'delhi ncr' ? ['delhi', 'new delhi', 'ncr'] : []),
        ...(activeCity.toLowerCase() === 'gurugram' ? ['gurgaon'] : []),
      ];
      const match = cityCounts.find((c) => {
        const lower = c.name.toLowerCase();
        return variants.some((v) => lower === v || lower.includes(v));
      });
      const count = match?.count ?? 0;
      const pageSuffix = currentPage > 1 ? ` - Page ${currentPage}` : '';
      const pageQuery = currentPage > 1 ? `?page=${currentPage}` : '';
      const extraFilters = !!(
        budgetMin ||
        budgetMax ||
        newOnly ||
        activeCategoryTab !== 'all' ||
        ownerRoleFilter !== 'all' ||
        (heroKeyword.trim() && (!activeLocality || heroKeyword.trim().toLowerCase() !== (activeLocalitySearch || activeLocality).trim().toLowerCase()))
      );

      if (activeLocality) {
        setSeo({
          title: `Properties in ${activeLocality}, ${activeCity}${pageSuffix} | Buy & Rent | TradeCall India`,
          description: `Verified properties for sale and rent in ${activeLocality}, ${activeCity}. Contact owners directly with zero brokerage on TradeCall India.`,
          path: `${window.location.pathname}${pageQuery}`,
          noindex: extraFilters || serverNoindexAtLoad || count === 0,
        });
        return;
      }

      setSeo({
        title: `Properties in ${activeCity}${pageSuffix} | Buy, Rent & Commercial`,
        description: count > 0
          ? `${count} properties for sale and rent in ${activeCity}. Explore verified flats, plots and houses with zero brokerage on TradeCall India.${pageSuffix}`
          : `Explore properties in ${activeCity}. Contact verified owners directly on TradeCall India.${pageSuffix}`,
        path: `/properties/${slug}${pageQuery}`,
        noindex: extraFilters || count < 5,
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: cityFaqs.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: {
              '@type': 'Answer',
              text: f.a
            }
          }))
        }
      });
    } else if (!activeCity && !loading) {
      setSeo({
        title: 'Buy, Sell & Rent Property - TradeCall India',
        description:
          'Buy, sell or rent flats, plots, houses and commercial property all over India with zero brokerage. Contact verified owners directly.',
        path: '/',
        jsonLd: {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: HOMEPAGE_FAQS.map((f) => ({
            '@type': 'Question',
            name: f.q,
            acceptedAnswer: {
              '@type': 'Answer',
              text: f.a
            }
          }))
        }
      });
    }
  }, [activeCity, activeLocality, activeLocalitySearch, loading, cityCounts, cityFaqs, typeHubDef, typeHubData, currentPage, budgetMin, budgetMax, heroKeyword, newOnly, activeCategoryTab, ownerRoleFilter, serverNoindexAtLoad]);

  // Active Listings count: When user is filtering (search, city, type), show the filtered total count;
  // otherwise show the full database active property listings count from stats (e.g. 275)
  const activeListingsCount = hasActiveFilters ? totalListings : (stats?.active_listings ?? totalListings);
  const activeUsersCount = stats && stats.registered_users > 0 ? `${stats.registered_users}+` : '147+';
  const citiesCoveredCount = hasActiveFilters ? cityCounts.length : (stats?.cities_covered ?? (cityCounts.length > 0 ? cityCounts.length : 27));
  const newCount = stats?.new_today !== undefined ? stats.new_today : newListingsCount;

  // Waits a frame so the filtered list has rendered before scrolling to it
  const scrollToSection = (id: string): void => {
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }));
  };

  // Featured cards slide when there is more than 1 card; circular carousel rotates seamlessly
  const featuredSlides = featuredListings.length > 1;

  // Circular carousel: triplicate list so after the last card, the first card appears seamlessly
  const circularListings = useMemo(() => {
    if (!featuredSlides) return featuredListings;
    return [...featuredListings, ...featuredListings, ...featuredListings];
  }, [featuredListings, featuredSlides]);

  // Start at the beginning of the middle clone
  useEffect(() => {
    setWithTransition(false);
    setCarouselIndex(featuredSlides ? featuredListings.length : 0);
  }, [featuredListings.length, featuredSlides]);

  // Once a slide has moved out of the middle clone, snap back into it without animation.
  // Timed rather than tied to transitionend, which never fires in a background tab and let the index run off into blank space.
  useEffect(() => {
    const n = featuredListings.length;
    if (!featuredSlides || (carouselIndex >= n && carouselIndex < 2 * n)) return;
    const id = window.setTimeout(() => {
      setWithTransition(false);
      setCarouselIndex((prev) => (((prev - n) % n) + n) % n + n);
    }, 500);
    return () => window.clearTimeout(id);
  }, [carouselIndex, featuredListings.length, featuredSlides]);

  // Re-enable CSS transition on the next frame after an instant snap
  useEffect(() => {
    if (!withTransition) {
      const id = requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setWithTransition(true);
        });
      });
      return () => cancelAnimationFrame(id);
    }
  }, [withTransition]);

  const slideCarousel = (dir: number): void => {
    setWithTransition(true);
    setCarouselIndex((prev) => prev + dir);
  };

  // Auto slide periodically, pausing when user hovers over the carousel
  useEffect(() => {
    if (!featuredSlides || isCarouselHovered || hasActiveFilters) return;
    const interval = setInterval(() => {
      if (document.hidden) return;
      setWithTransition(true);
      setCarouselIndex((prev) => prev + 1);
    }, 4500);
    return () => clearInterval(interval);
  }, [featuredSlides, isCarouselHovered, hasActiveFilters]);

  const handleTouchStart = (e: React.TouchEvent): void => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent): void => {
    if (touchStartX.current === null) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (featuredSlides && Math.abs(diff) > 40) {
      slideCarousel(diff > 0 ? 1 : -1);
    }
    touchStartX.current = null;
  };

  // Favourite businesses carousel
  const featuredBizSlides = featuredBusinesses.length > 1;

  const circularBusinesses = useMemo(() => {
    if (!featuredBizSlides) return featuredBusinesses;
    return [...featuredBusinesses, ...featuredBusinesses, ...featuredBusinesses];
  }, [featuredBusinesses, featuredBizSlides]);

  useEffect(() => {
    setBizWithTransition(false);
    setBizCarouselIndex(featuredBizSlides ? featuredBusinesses.length : 0);
  }, [featuredBusinesses.length, featuredBizSlides]);

  useEffect(() => {
    const n = featuredBusinesses.length;
    if (!featuredBizSlides || (bizCarouselIndex >= n && bizCarouselIndex < 2 * n)) return;
    const id = window.setTimeout(() => {
      setBizWithTransition(false);
      setBizCarouselIndex((prev) => (((prev - n) % n) + n) % n + n);
    }, 500);
    return () => window.clearTimeout(id);
  }, [bizCarouselIndex, featuredBusinesses.length, featuredBizSlides]);

  useEffect(() => {
    if (!bizWithTransition) {
      const id = requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setBizWithTransition(true);
        });
      });
      return () => cancelAnimationFrame(id);
    }
  }, [bizWithTransition]);

  const slideBizCarousel = (dir: number): void => {
    setBizWithTransition(true);
    setBizCarouselIndex((prev) => prev + dir);
  };

  useEffect(() => {
    if (!featuredBizSlides || isBizCarouselHovered || hasActiveFilters) return;
    const interval = setInterval(() => {
      if (document.hidden) return;
      setBizWithTransition(true);
      setBizCarouselIndex((prev) => prev + 1);
    }, 4500);
    return () => clearInterval(interval);
  }, [featuredBizSlides, isBizCarouselHovered, hasActiveFilters]);

  const handleBizTouchStart = (e: React.TouchEvent): void => {
    bizTouchStartX.current = e.touches[0].clientX;
  };

  const handleBizTouchEnd = (e: React.TouchEvent): void => {
    if (bizTouchStartX.current === null) return;
    const diff = bizTouchStartX.current - e.changedTouches[0].clientX;
    if (featuredBizSlides && Math.abs(diff) > 40) {
      slideBizCarousel(diff > 0 ? 1 : -1);
    }
    bizTouchStartX.current = null;
  };

  const handleClearFilters = (): void => {
    setSelectedCities([]);
    setBudgetMin('');
    setBudgetMax('');
    setHeroCity('');
    setCityInput('');
    setHeroType('');
    setTypeInput('');
    setHeroKeyword('');
    setActiveCategoryTab('all');
    setOwnerRoleFilter('all');
    setNewOnly(false);
    setAllCitiesPicked(false);
    setAllTypesPicked(false);
    setAnyBudgetPicked(false);
    if (onCitySelect) onCitySelect('');
  };

  const showAllListings = (): void => {
    handleClearFilters();
    setCurrentPage(1);
    scrollToSection('listings');
  };

  const showNewListings = (): void => {
    handleClearFilters();
    setNewOnly(true);
    setCurrentPage(1);
    scrollToSection('listings');
  };

  const showCityListings = (city: string): void => {
    handleClearFilters();
    handleSelectCity(city);
    setShowCitiesPanel(false);
    setCurrentPage(1);
    scrollToSection('listings');
  };

  // Listings returned from server are already filtered and paginated for currentPage
  const filteredListings = listings;
  const pagedListings = listings;
  const page = Math.min(currentPage, totalPages);

  // Back to the first page whenever the filters change (skip initial mount to honor URL ?page=)
  useEffect(() => {
    if (isInitialFilterMount.current) {
      isInitialFilterMount.current = false;
      return;
    }
    setCurrentPage(1);
  }, [newOnly, selectedCities, heroCity, heroKeyword, heroType, activeCategoryTab, budgetMin, budgetMax]);

  const getPageUrl = (targetPage: number): string => {
    const params = new URLSearchParams(window.location.search);
    if (targetPage > 1) {
      params.set('page', String(targetPage));
    } else {
      params.delete('page');
    }
    const qs = params.toString();
    return qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
  };

  const goToPage = (next: number): void => {
    setCurrentPage(next);
    const nextUrl = getPageUrl(next);
    window.history.pushState(null, '', nextUrl);
    scrollToSection('listings');
  };

  const openListing = (listing: Listing): void => {
    onNavigate('listing-detail', listing);
  };

  // Industry standard navigation handler: preserves native browser right-click & middle-click
  const handleListingLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, listing: Listing): void => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) {
      return;
    }
    e.preventDefault();
    openListing(listing);
  };

  const renderListingCard = (listing: Listing, asList = false) => {
    const imgSrc = getFirstImageUrl(listing);
    const priceStr = formatListingPrice(listing.price);
    const pType = propTypeLabel(listing.prop_type || listing.form_data?.propType || '') || 'Property';
    const title = publicListingTitle(listing);

    const listingUrl = getListingUrl(listing);

    return (
      <div
        key={listing.id}
        className={`listing-card${asList ? ' listing-card--list' : ''}`}
      >
        <a
          href={listingUrl}
          className="card-stretched-link"
          aria-label={title}
          onClick={(e) => handleListingLinkClick(e, listing)}
        />
        <div
          className="card-img-wrap"
          style={cardImageBackdrop(imgSrc)}
        >
          <img
            src={imgSrc}
            alt={title}
            className="card-img"
            loading="lazy"
            decoding="async"
            onError={(e) => {
              const target = e.currentTarget;
              target.onerror = null;
              target.src = '/placeholder-property.svg';
            }}
          />
          {listing.verified === 1 && (
            <span className="badge-verified">
              <i className="fas fa-check-circle"></i> Verified
            </span>
          )}
          {(() => {
            const sm = getViewerStatusMeta(listing.status);
            return sm ? (
              <span className="card-status-ribbon" style={{ background: sm.tagBg }}>
                <i className={`fas ${sm.icon}`} style={{ marginRight: '5px' }}></i>
                {sm.shortLabel}
              </span>
            ) : null;
          })()}
          {listing.owner_role && (
            <span
              className={`badge-poster-role badge-poster-${listing.owner_role.toLowerCase()}`}
              style={{
                position: 'absolute',
                bottom: '10px',
                left: '10px',
                background: listing.owner_role === 'Owner' ? '#0c6253' : listing.owner_role === 'Builder' ? '#7c3aed' : '#1d4ed8',
                color: '#fff',
                borderRadius: '4px',
                padding: '3px 8px',
                fontSize: '11px',
                fontWeight: 700,
                letterSpacing: '0.3px',
                zIndex: 2,
                boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
              }}
            >
              {listing.owner_role === 'Owner' ? '👤 Owner' : listing.owner_role === 'Builder' ? '🏗️ Builder' : '🏢 Agent'}
            </span>
          )}
          <span
            className="badge-featured"
            style={{
              top: '12px',
              left: '12px',
              background: 'rgba(0,0,0,0.65)',
              color: '#fff',
              borderRadius: '4px',
              padding: '4px 8px',
              fontSize: '11px',
              textTransform: 'capitalize'
            }}
          >
            {pType}
          </span>

          <button
            type="button"
            onClick={(e) => void handleToggleWishlist(e, listing.id)}
            title={wishlistIds.has(listing.id) ? 'Remove from Wishlist' : 'Save to Wishlist'}
            style={{
              position: 'absolute',
              top: '12px',
              right: '12px',
              width: '34px',
              height: '34px',
              borderRadius: '50%',
              background: '#fff',
              border: 'none',
              boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: wishlistIds.has(listing.id) ? '#dc2626' : '#9ca3af',
              fontSize: '15px',
              zIndex: 3,
              transition: 'transform 0.15s ease'
            }}
          >
            <i className={wishlistIds.has(listing.id) ? 'fas fa-heart' : 'far fa-heart'}></i>
          </button>
        </div>

        <div className="card-body">
          <div className="card-price">{priceStr}</div>
          <h3 className="card-title">{title}</h3>
          <div className="card-location">
            <i className="fas fa-map-marker-alt"></i>
            <span>{listing.location}</span>
          </div>
          <div className="card-footer card-footer-actions">
            <a
              href={listingUrl}
              className="btn-view"
              onClick={(e) => handleListingLinkClick(e, listing)}
            >
              <i className="fas fa-info-circle"></i> Details
            </a>
            <button
              type="button"
              className={`btn-wishlist ${wishlistIds.has(listing.id) ? 'active' : ''}`}
              onClick={(e) => void handleToggleWishlist(e, listing.id)}
            >
              <i className={wishlistIds.has(listing.id) ? 'fas fa-heart' : 'far fa-heart'}></i>
              <span>Wishlist</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderBusinessCard = (business: Listing, keyOverride?: string) => {
    const imgSrc = getFirstImageUrl(business);
    const categoryName: string = getPrimaryBusinessCategory(business) || 'Business';
    const isSaved = wishlistIds.has(business.id);

    const businessUrl = getListingUrl(business);

    return (
      <div
        key={keyOverride || `business-${business.id}`}
        className="listing-card featured-card business-featured-card"
      >
        <a
          href={businessUrl}
          className="card-stretched-link"
          aria-label={business.title}
          onClick={(e) => handleListingLinkClick(e, business)}
        />
        <div className="card-img-wrap" style={cardImageBackdrop(imgSrc)}>
          <img
            src={imgSrc}
            alt={business.title}
            className="card-img"
            loading="lazy"
            decoding="async"
            onError={(e) => {
              const target = e.currentTarget;
              target.onerror = null;
              target.src = '/placeholder-property.svg';
            }}
          />
          {business.verified === 1 && (
            <span className="badge-verified">
              <i className="fas fa-check-circle"></i> Verified
            </span>
          )}
          {(() => {
            const sm = getViewerStatusMeta(business.status);
            return sm ? (
              <span className="card-status-ribbon" style={{ background: sm.tagBg }}>
                <i className={`fas ${sm.icon}`} style={{ marginRight: '5px' }}></i>
                {sm.shortLabel}
              </span>
            ) : null;
          })()}
          <span
            className="badge-featured"
            style={{
              top: '12px',
              left: '12px',
              background: '#0d7a5f',
              color: '#fff',
              borderRadius: '4px',
              padding: '4px 8px',
              fontSize: '11px',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px'
            }}
          >
            <i className="fas fa-crown" style={{ color: '#fbbf24', fontSize: '10px' }}></i> Featured Business
          </span>

          <button
            type="button"
            onClick={(e) => void handleToggleWishlist(e, business.id)}
            title={isSaved ? 'Remove from Wishlist' : 'Save to Wishlist'}
            style={{
              position: 'absolute',
              top: '12px',
              right: '12px',
              width: '34px',
              height: '34px',
              borderRadius: '50%',
              background: '#fff',
              border: 'none',
              boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: isSaved ? '#dc2626' : '#9ca3af',
              fontSize: '15px',
              zIndex: 3,
              transition: 'transform 0.15s ease'
            }}
          >
            <i className={isSaved ? 'fas fa-heart' : 'far fa-heart'}></i>
          </button>
        </div>

        <div className="card-body">
          <h3
            className="card-price"
            title={business.title}
            style={{
              margin: '0 0 6px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            }}
          >
            {business.title}
          </h3>
          <div
            className="card-title"
            title={categoryName}
            style={{ minHeight: 'auto', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <i className="fas fa-store" style={{ fontSize: '12px', color: '#6b7280' }}></i>
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {categoryName}
            </span>
          </div>
          <div className="card-location">
            <i className="fas fa-map-marker-alt"></i>
            <span>{business.location}</span>
          </div>
          <div className="card-features" style={{ fontSize: '12px', color: '#6b7280', marginBottom: '12px' }}>
            Contact: <strong>{business.owner_name || (business.form_data as any)?.person || (business.form_data as any)?.name || 'Business Owner'}</strong>
          </div>
          <div className="card-footer card-footer-actions">
            <a
              href={businessUrl}
              className="btn-view"
              onClick={(e) => handleListingLinkClick(e, business)}
            >
              <i className="fas fa-info-circle"></i> Details
            </a>
            <button
              type="button"
              className={`btn-wishlist ${isSaved ? 'active' : ''}`}
              onClick={(e) => void handleToggleWishlist(e, business.id)}
            >
              <i className={isSaved ? 'fas fa-heart' : 'far fa-heart'}></i>
              <span>Wishlist</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="home-page">
      {/* Hero Section */}
      <section className="hero">
        <div className="hero-overlay"></div>
        <div className="container hero-content">
          <h1>{activeCity ? (activeLocality ? `Properties in ${activeLocality}, ${activeCity}` : typeHubDef ? `${typeHubDef.name} in ${activeCity}` : `Properties in ${activeCity}`) : 'Buy, Rent & Sell Property'}</h1>

          <div className="search-box">
            <div className="search-form">
              <div className="city-autocomplete-wrap" ref={cityWrapperRef}>
                <div className="city-autocomplete-box">
                  <i className="fas fa-map-marker-alt city-autocomplete-icon"></i>
                  <input
                    type="text"
                    id="heroCityInput"
                    className="city-autocomplete-input"
                    placeholder="Select City / Locality"
                    value={cityInput || (allCitiesPicked ? 'All Cities' : '')}
                    onChange={handleCityInputChange}
                    onFocus={(e) => {
                      ensureCitiesLoaded();
                      if (allCitiesPicked) e.target.select();
                      setShowCitySuggestions(true);
                    }}
                    onPointerDown={() => ensureCitiesLoaded()}
                    onTouchStart={() => ensureCitiesLoaded()}
                    onKeyDown={handleCityKeyDown}
                    autoComplete="off"
                  />
                  {cityInput || allCitiesPicked ? (
                    <button
                      type="button"
                      className="city-autocomplete-clear"
                      onClick={() => { handleSelectCity('All Cities'); setAllCitiesPicked(false); }}
                      title="Clear city"
                    >
                      <i className="fas fa-times"></i>
                    </button>
                  ) : (
                    <i className="fas fa-chevron-down city-autocomplete-chevron"></i>
                  )}
                </div>

                {showCitySuggestions && (
                  <ul className="city-autocomplete-dropdown">
                    {citiesLoading && allCitiesList.length === 0 && (
                      <li className="city-autocomplete-item" style={{ color: '#94a3b8', fontStyle: 'italic', pointerEvents: 'none' }}>
                        <i className="fas fa-spinner fa-spin" style={{ marginRight: '6px' }}></i>
                        <span>Loading cities...</span>
                      </li>
                    )}
                    {!cityInput.trim() && (
                      <li
                        className={`city-autocomplete-item ${!heroCity ? 'active' : ''}`}
                        onMouseDown={() => handleSelectCity('All Cities')}
                      >
                        <i className="fas fa-globe"></i>
                        <span>All Cities</span>
                      </li>
                    )}
                    {citySuggestions.map((city, idx) => (
                      <li
                        key={city}
                        className={`city-autocomplete-item ${highlightedIndex === idx ? 'active' : ''}`}
                        onMouseDown={() => handleSelectCity(city)}
                      >
                        <i className="fas fa-map-marker-alt"></i>
                        <span>{city}</span>
                      </li>
                    ))}
                    {citySuggestions.length === 0 && (
                      <li className="city-autocomplete-empty">
                        No matching cities found
                      </li>
                    )}
                  </ul>
                )}
              </div>

              {/* Property Type Searchable Autocomplete */}
              <div className="type-autocomplete-wrap" ref={typeWrapperRef}>
                <div className="type-autocomplete-box">
                  <i className="fas fa-building type-autocomplete-icon"></i>
                  <input
                    type="text"
                    id="heroTypeInput"
                    className="type-autocomplete-input"
                    placeholder="Select Property Type"
                    value={typeInput || (allTypesPicked ? 'All Property Types' : '')}
                    onChange={handleTypeInputChange}
                    onFocus={(e) => { if (allTypesPicked) e.target.select(); setShowTypeSuggestions(true); }}
                    onKeyDown={handleTypeKeyDown}
                    autoComplete="off"
                  />
                  {heroType || allTypesPicked ? (
                    <button
                      type="button"
                      className="type-autocomplete-clear"
                      onClick={() => handleSelectType(null)}
                      title="Clear property type"
                    >
                      <i className="fas fa-times"></i>
                    </button>
                  ) : (
                    <i className="fas fa-chevron-down type-autocomplete-chevron"></i>
                  )}
                </div>

                {showTypeSuggestions && (
                  <ul className="type-autocomplete-dropdown">
                    {typeSuggestions.map((typeObj, idx) => (
                      <li
                        key={typeObj.value || 'all'}
                        className={`type-autocomplete-item ${typeHighlightedIndex === idx || (heroType === typeObj.value && (!typeObj.value ? !heroType : true)) ? 'active' : ''}`}
                        onMouseDown={() => handleSelectType(typeObj)}
                      >
                        <i className={`fas ${typeObj.icon}`}></i>
                        <span>{typeObj.label}</span>
                      </li>
                    ))}
                    {typeSuggestions.length === 0 && (
                      <li className="type-autocomplete-empty">
                        No matching property types found
                      </li>
                    )}
                  </ul>
                )}
              </div>

              {/* Budget Searchable Dropdown */}
              <div className="budget-dropdown-wrap" ref={budgetWrapperRef}>
                <div
                  className="budget-box"
                  onClick={() => setShowBudgetDropdown(!showBudgetDropdown)}
                >
                  <i className="fas fa-rupee-sign budget-icon"></i>
                  <input
                    type="text"
                    id="heroBudgetInput"
                    className="budget-input"
                    placeholder="Select Budget"
                    value={getBudgetLabel() || (anyBudgetPicked ? 'Any Budget' : '')}
                    readOnly
                  />
                  {(budgetMin || budgetMax || anyBudgetPicked) ? (
                    <button
                      type="button"
                      className="budget-clear"
                      onClick={handleClearBudget}
                      title="Clear budget"
                    >
                      <i className="fas fa-times"></i>
                    </button>
                  ) : (
                    <i className="fas fa-chevron-down budget-chevron"></i>
                  )}
                </div>

                {showBudgetDropdown && (
                  <div className="budget-menu">
                    <div className="budget-menu-title">Select Budget Range</div>
                    <div className="budget-custom-row">
                      <input
                        type="text"
                        inputMode="numeric"
                        className="budget-custom-input"
                        placeholder="Min (₹)"
                        value={budgetMin}
                        onKeyDown={(e) => {
                          if (['-', '+', 'e', 'E', '.'].includes(e.key)) e.preventDefault();
                        }}
                        onChange={(e) => setBudgetMin(e.target.value.replace(/\D/g, ''))}
                        onClick={(e) => e.stopPropagation()}
                      />
                      <span className="budget-custom-sep">to</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        className="budget-custom-input"
                        placeholder="Max (₹)"
                        value={budgetMax}
                        onKeyDown={(e) => {
                          if (['-', '+', 'e', 'E', '.'].includes(e.key)) e.preventDefault();
                        }}
                        onChange={(e) => setBudgetMax(e.target.value.replace(/\D/g, ''))}
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                    <div className="budget-presets-list">
                      <button
                        type="button"
                        className={`budget-preset-item ${(!budgetMin && !budgetMax) ? 'active' : ''}`}
                        onClick={() => { setBudgetMin(''); setBudgetMax(''); setAnyBudgetPicked(true); setShowBudgetDropdown(false); }}
                      >
                        <span>Any Budget</span>
                        {(!budgetMin && !budgetMax) && <i className="fas fa-check"></i>}
                      </button>
                      {BUDGET_PRESETS.map((preset) => {
                        const isSelected = budgetMin === preset.min && budgetMax === preset.max;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            className={`budget-preset-item ${isSelected ? 'active' : ''}`}
                            onClick={() => handleSelectBudgetPreset(preset)}
                          >
                            <span>{preset.label}</span>
                            {isSelected && <i className="fas fa-check"></i>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <input
                type="text"
                className="search-input"
                placeholder="Search locality, title or keyword..."
                value={heroKeyword}
                onChange={(e) => setHeroKeyword(e.target.value)}
              />

              <button
                type="button"
                className="btn-search"
                onClick={() => {
                  const el = document.getElementById('listings');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                <i className="fas fa-search"></i> Search
              </button>
            </div>
          </div>

          {/* Metrics Container directly below search box */}
          <div className="container metrics-inner">
            <button type="button" className="metric-item metric-clickable" onClick={showAllListings} title="Show all active listings">
              <span className="metric-icon"><i className="fas fa-list-ul"></i></span>
              <div>
                <span className="metric-num">{activeListingsCount}</span>
                <div className="metric-label">Active Listings</div>
              </div>
            </button>
            <button
              type="button"
              className="metric-item metric-clickable"
              onClick={() => {
                if (!user && onOpenAuth) {
                  onOpenAuth({
                    title: 'Join TradeCall India',
                    subtitle: 'Create a free account to post properties or contact owners directly.',
                    icon: 'fa-users'
                  });
                } else if (onNavigate) {
                  onNavigate('about');
                }
              }}
              title="Active registered users on TradeCall India"
            >
              <span className="metric-icon"><i className="fas fa-users"></i></span>
              <div>
                <span className="metric-num">{activeUsersCount}</span>
                <div className="metric-label">Active Users</div>
              </div>
            </button>
            <div className="metric-cities-wrap" ref={citiesPanelRef}>
              <button
                type="button"
                className="metric-item metric-clickable"
                onClick={() => setShowCitiesPanel((v) => !v)}
                title="Show cities covered"
                aria-expanded={showCitiesPanel}
              >
                <span className="metric-icon"><i className="fas fa-map-marker-alt"></i></span>
                <div>
                  <span className="metric-num">{citiesCoveredCount}</span>
                  <div className="metric-label">Cities Covered <i className="fas fa-chevron-down" style={{ fontSize: '9px' }}></i></div>
                </div>
              </button>
              {showCitiesPanel && (
                <ul className="metric-cities-panel">
                  {cityCounts.length === 0 ? (
                    <li className="metric-cities-empty">No cities yet</li>
                  ) : cityCounts.map((c) => (
                    <li key={c.name}>
                      <button type="button" onClick={() => showCityListings(c.name)}>
                        <span><i className="fas fa-map-marker-alt"></i> {c.name}</span>
                        <span className="metric-cities-count">{c.count}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <button type="button" className="metric-item metric-clickable" onClick={showNewListings} title="Show listings posted today">
              <span className="metric-icon"><i className="fas fa-chart-line"></i></span>
              <div>
                <span className="metric-num">{newCount}</span>
                <div className="metric-label">New Today</div>
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* Popular Cities Section (Magicbricks style) */}
      {!hasActiveFilters && (
      <section className="popular-cities-section" id="popular-cities">
        <div className="container">
          <div className="section-header">
            <div>
              <h2>
                <i className="fas fa-city" style={{ color: '#0d7a5f', marginRight: '8px' }}></i>
                Explore Properties in Popular Cities
              </h2>
              <p>Verified residential and commercial properties with zero brokerage in top hubs</p>
            </div>
            <a
              href="/cities"
              className="btn-outline-green"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('cities');
              }}
            >
              All Indian Cities <i className="fas fa-arrow-right"></i>
            </a>
          </div>

          <div className="popular-cities-grid">
            {POPULAR_BROWSE_CITIES.map((city) => {
              const cVariants = [
                city.name.toLowerCase(),
                city.slug.toLowerCase(),
                ...(city.name.toLowerCase() === 'ballabgarh' ? ['ballabhgarh'] : []),
              ];
              const count = cityCounts.find((c) => {
                const lower = c.name.toLowerCase();
                return cVariants.some((v) => lower === v || lower.includes(v));
              })?.count;

              return (
                <a
                  key={city.slug}
                  href={`/properties/${city.slug}`}
                  className="city-browse-card"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('properties-city', city.slug);
                  }}
                >
                  <span className="city-browse-name">
                    <i className="fas fa-map-marker-alt" style={{ color: '#0d7a5f', fontSize: '12px' }}></i>
                    {city.name}
                  </span>
                  <span className="city-browse-state">{city.state}</span>
                  {count !== undefined && count > 0 ? (
                    <span className="city-browse-count">{count} {count === 1 ? 'listing' : 'listings'}</span>
                  ) : (
                    <span className="city-browse-count" style={{ background: '#f1f5f9', color: '#64748b' }}>Explore</span>
                  )}
                </a>
              );
            })}
          </div>
        </div>
      </section>
      )}

      {/* Featured Listings Section */}
      {!hasActiveFilters && (
      <section className="featured-section" id="featured">
        <div className="container">
          <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '18px' }}>
            <div>
              <h2>
                <i className="fas fa-star" style={{ color: '#f59e0b', marginRight: '8px' }}></i>
                Featured Listings
              </h2>
              <p>Promoted properties across all cities</p>
            </div>
            {featuredSlides && (
              <div className="carousel-nav-header">
                <button
                  type="button"
                  className="carousel-nav-btn prev"
                  onClick={() => slideCarousel(-1)}
                  aria-label="Previous featured listings"
                  title="Previous"
                >
                  <i className="fas fa-chevron-left"></i>
                </button>
                <button
                  type="button"
                  className="carousel-nav-btn next"
                  onClick={() => slideCarousel(1)}
                  aria-label="Next featured listings"
                  title="Next"
                >
                  <i className="fas fa-chevron-right"></i>
                </button>
              </div>
            )}
          </div>

          <div
            className="carousel-wrapper"
            onMouseEnter={() => setIsCarouselHovered(true)}
            onMouseLeave={() => setIsCarouselHovered(false)}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            {featuredSlides && (
              <button
                type="button"
                className="carousel-btn prev"
                onClick={() => slideCarousel(-1)}
                aria-label="Previous featured listings"
              >
                <i className="fas fa-chevron-left"></i>
              </button>
            )}

            <div className="carousel-viewport">
            {loading ? (
              <div style={{ textAlign: 'center', padding: '50px 20px', color: '#6b7280', width: '100%' }}>
                <i className="fas fa-spinner fa-spin fa-2x" style={{ color: '#0c6253', marginBottom: '12px' }}></i>
                <div>Loading featured listings...</div>
              </div>
            ) : featuredListings.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px', color: '#6b7280', width: '100%' }}>
                No featured listings yet
              </div>
            ) : (
            <div
              className={`carousel-track ${featuredSlides ? '' : 'static'}`}
              id="carouselTrack"
              style={featuredSlides ? {
                transform: `translateX(calc(${-carouselIndex} * (100% + 20px) / var(--per-view)))`,
                transition: withTransition ? 'transform 0.45s cubic-bezier(0.4, 0, 0.2, 1)' : 'none'
              } : undefined}
            >
              {circularListings.map((listing, index) => {
                const imgSrc = getFirstImageUrl(listing);
                const priceStr = formatListingPrice(listing.price);
                const pType = propTypeLabel(listing.prop_type || listing.form_data?.propType || '') || 'Plot';
                const title = publicListingTitle(listing);
                const isSaved = wishlistIds.has(listing.id);

                  const itemUrl = getListingUrl(listing);

                  return (
                    <div
                      key={`featured-${listing.id}-${index}`}
                      className="listing-card featured-card"
                    >
                      <a
                        href={itemUrl}
                        className="card-stretched-link"
                        aria-label={title}
                        onClick={(e) => handleListingLinkClick(e, listing)}
                      />
                      <div className="card-img-wrap" style={cardImageBackdrop(imgSrc)}>
                        <img
                          src={imgSrc}
                          alt={title}
                          className="card-img"
                          loading="lazy"
                          decoding="async"
                          onError={(e) => {
                            const target = e.currentTarget;
                            target.onerror = null;
                            target.src = '/placeholder-property.svg';
                          }}
                        />
                        {listing.verified === 1 && (
                          <span className="badge-verified">
                            <i className="fas fa-check-circle"></i> Verified
                          </span>
                        )}
                        {(() => {
                          const sm = getViewerStatusMeta(listing.status);
                          return sm ? (
                            <span className="card-status-ribbon" style={{ background: sm.tagBg }}>
                              <i className={`fas ${sm.icon}`} style={{ marginRight: '5px' }}></i>
                              {sm.shortLabel}
                            </span>
                          ) : null;
                        })()}
                        <span
                          className="badge-featured"
                          style={{
                            top: '12px',
                            left: '12px',
                            background: 'rgba(0,0,0,0.65)',
                            color: '#fff',
                            borderRadius: '4px',
                            padding: '4px 8px',
                            fontSize: '11px',
                            textTransform: 'capitalize'
                          }}
                        >
                          {pType}
                        </span>
                      </div>

                      <div className="card-body">
                        <div className="card-price">{priceStr}</div>
                        <h3 className="card-title">{title}</h3>
                        <div className="card-location">
                          <i className="fas fa-map-marker-alt"></i>
                          <span>{listing.location}</span>
                        </div>
                        <div className="card-footer card-footer-actions">
                          <a
                            href={itemUrl}
                            className="btn-view"
                            onClick={(e) => handleListingLinkClick(e, listing)}
                          >
                            <i className="fas fa-info-circle"></i> Details
                          </a>
                          <button
                            type="button"
                            className={`btn-wishlist ${isSaved ? 'active' : ''}`}
                            onClick={(e) => void handleToggleWishlist(e, listing.id)}
                          >
                            <i className={isSaved ? 'fas fa-heart' : 'far fa-heart'}></i>
                            <span>Wishlist</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
              })}
            </div>
            )}
            </div>

            {featuredSlides && (
              <button
                type="button"
                className="carousel-btn next"
                onClick={() => slideCarousel(1)}
                aria-label="Next featured listings"
              >
                <i className="fas fa-chevron-right"></i>
              </button>
            )}
          </div>
        </div>
      </section>
      )}

      {/* TC Favourite Businesses Section */}
      {!hasActiveFilters && featuredBusinesses.length > 0 && (
      <section className="recent-section tc-favourite-businesses-section" id="favourite-businesses">
        <div className="container">
          <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h2>
                <i className="fas fa-crown" style={{ color: '#f59e0b', marginRight: '8px' }}></i>
                TC Favourite Businesses
              </h2>
              <p>Handpicked &amp; featured local businesses on TradeCall</p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              {featuredBizSlides && (
                <div className="carousel-nav-header">
                  <button
                    type="button"
                    className="carousel-nav-btn prev"
                    onClick={() => slideBizCarousel(-1)}
                    aria-label="Previous favourite businesses"
                    title="Previous"
                  >
                    <i className="fas fa-chevron-left"></i>
                  </button>
                  <button
                    type="button"
                    className="carousel-nav-btn next"
                    onClick={() => slideBizCarousel(1)}
                    aria-label="Next favourite businesses"
                    title="Next"
                  >
                    <i className="fas fa-chevron-right"></i>
                  </button>
                </div>
              )}
              <button
                type="button"
                className="btn-outline-green"
                onClick={() => onNavigate('business-directory')}
                style={{ fontSize: '13px', padding: '6px 14px', borderRadius: '8px', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                Explore Business Directory <i className="fas fa-arrow-right"></i>
              </button>
            </div>
          </div>
          <div
            className="carousel-wrapper"
            onMouseEnter={() => setIsBizCarouselHovered(true)}
            onMouseLeave={() => setIsBizCarouselHovered(false)}
            onTouchStart={handleBizTouchStart}
            onTouchEnd={handleBizTouchEnd}
          >
            {featuredBizSlides && (
              <button
                type="button"
                className="carousel-btn prev"
                onClick={() => slideBizCarousel(-1)}
                aria-label="Previous favourite businesses"
              >
                <i className="fas fa-chevron-left"></i>
              </button>
            )}

            <div className="carousel-viewport">
              <div
                className={`carousel-track ${featuredBizSlides ? '' : 'static'}`}
                id="bizCarouselTrack"
                style={featuredBizSlides ? {
                  transform: `translateX(calc(${-bizCarouselIndex} * (100% + 20px) / var(--per-view)))`,
                  transition: bizWithTransition ? 'transform 0.45s cubic-bezier(0.4, 0, 0.2, 1)' : 'none'
                } : undefined}
              >
                {circularBusinesses.map((b, index) =>
                  renderBusinessCard(b, `biz-featured-${index}`)
                )}
              </div>
            </div>

            {featuredBizSlides && (
              <button
                type="button"
                className="carousel-btn next"
                onClick={() => slideBizCarousel(1)}
                aria-label="Next favourite businesses"
              >
                <i className="fas fa-chevron-right"></i>
              </button>
            )}
          </div>
        </div>
      </section>
      )}

      {/* Listings Section */}
      <section className="listings-section" id="listings">
        <div className="container">
          <div className="listings-header-bar">
            <div className="listings-header-info">
              <div className="listings-title-row">
                <h2>
                  <span className="listings-title-icon">
                    <i className="fas fa-clock"></i>
                  </span>
                  {typeHubDef ? `Verified ${typeHubDef.name} in ${activeCity}` : 'Recent Listings'}
                </h2>
                {!loading && (
                  <span className="listings-count-badge">
                    {totalListings} {totalListings === 1 ? 'property' : 'properties'}
                  </span>
                )}
              </div>
              <p className="listings-header-sub">
                {activeLocality
                  ? `Verified properties in ${activeLocality}, ${activeCity}`
                  : typeHubDef
                    ? `${typeHubDef.name} in ${activeCity} listed by owners and dealers, with zero brokerage`
                    : 'Latest verified properties posted on TradeCall'}
              </p>
            </div>

            <div className="listings-header-actions">
              <div className="category-tabs" role="tablist" aria-label="Listing Category">
                <button
                  type="button"
                  className={`cat-tab ${activeCategoryTab === 'all' ? 'active' : ''}`}
                  onClick={() => setActiveCategoryTab('all')}
                >
                  All
                </button>
                <button
                  type="button"
                  className={`cat-tab ${activeCategoryTab === 'sale' ? 'active' : ''}`}
                  onClick={() => setActiveCategoryTab('sale')}
                >
                  For Sale
                </button>
                <button
                  type="button"
                  className={`cat-tab ${activeCategoryTab === 'rent' ? 'active' : ''}`}
                  onClick={() => setActiveCategoryTab('rent')}
                >
                  For Rent
                </button>
                <button
                  type="button"
                  className={`cat-tab ${activeCategoryTab === 'buy' ? 'active' : ''}`}
                  onClick={() => setActiveCategoryTab('buy')}
                >
                  For Buy
                </button>
                <button
                  type="button"
                  className={`cat-tab ${activeCategoryTab === 'verified' ? 'active' : ''}`}
                  onClick={() => setActiveCategoryTab('verified')}
                >
                  <i className="fas fa-shield-alt" style={{ marginRight: '5px' }}></i>
                  Verified Only
                </button>
              </div>

              <div className="listings-divider"></div>

              <div className="category-tabs role-tabs" role="tablist" aria-label="Listed By">
                <span className="role-tabs-label">
                  Listed by:
                </span>
                <button
                  type="button"
                  className={`cat-tab ${ownerRoleFilter === 'all' ? 'active' : ''}`}
                  onClick={() => { setOwnerRoleFilter('all'); setCurrentPage(1); }}
                >
                  All
                </button>
                <button
                  type="button"
                  className={`cat-tab ${ownerRoleFilter === 'Owner' ? 'active' : ''}`}
                  onClick={() => { setOwnerRoleFilter('Owner'); setCurrentPage(1); }}
                >
                  Owner
                </button>
                <button
                  type="button"
                  className={`cat-tab ${ownerRoleFilter === 'Agent' ? 'active' : ''}`}
                  onClick={() => { setOwnerRoleFilter('Agent'); setCurrentPage(1); }}
                >
                  Agent
                </button>
                <button
                  type="button"
                  className={`cat-tab ${ownerRoleFilter === 'Builder' ? 'active' : ''}`}
                  onClick={() => { setOwnerRoleFilter('Builder'); setCurrentPage(1); }}
                >
                  Builder
                </button>
              </div>

              <div className="listings-divider"></div>

              <div className="view-toggles" aria-label="View toggle">
                <button
                  type="button"
                  className={`view-btn ${viewType === 'grid' ? 'active' : ''}`}
                  onClick={() => setViewType('grid')}
                  title="Grid View"
                  aria-label="Grid View"
                >
                  <i className="fas fa-th"></i>
                </button>
                <button
                  type="button"
                  className={`view-btn ${viewType === 'list' ? 'active' : ''}`}
                  onClick={() => setViewType('list')}
                  title="List View"
                  aria-label="List View"
                >
                  <i className="fas fa-list"></i>
                </button>
              </div>
            </div>
          </div>

          {(newOnly || hasActiveFilters) && (
            <div className="listings-filter-bar">
              <div className="listings-filter-chips">
                <span className="listings-filter-label">Active filters:</span>
                {newOnly && (
                  <span className="listing-filter-chip">
                    <i className="fas fa-bolt" style={{ color: '#0c6253', marginRight: '4px' }}></i>
                    New today
                    <button type="button" onClick={() => setNewOnly(false)} title="Show all listings">
                      <i className="fas fa-times"></i>
                    </button>
                  </span>
                )}
                {activeCategoryTab !== 'all' && (
                  <span className="listing-filter-chip">
                    {activeCategoryTab === 'sale' ? 'For Sale' : activeCategoryTab === 'rent' ? 'For Rent' : activeCategoryTab === 'buy' ? 'For Buy' : 'Verified'}
                    <button type="button" onClick={() => setActiveCategoryTab('all')} title="Show all">
                      <i className="fas fa-times"></i>
                    </button>
                  </span>
                )}
                {ownerRoleFilter !== 'all' && (
                  <span className="listing-filter-chip">
                    Listed by: {ownerRoleFilter}
                    <button type="button" onClick={() => setOwnerRoleFilter('all')} title="Show all sellers">
                      <i className="fas fa-times"></i>
                    </button>
                  </span>
                )}
                {heroCity && (
                  <span className="listing-filter-chip">
                    <i className="fas fa-map-marker-alt" style={{ marginRight: '4px' }}></i>
                    {heroCity}
                    <button type="button" onClick={() => setHeroCity('')} title="Clear city">
                      <i className="fas fa-times"></i>
                    </button>
                  </span>
                )}
                {heroType && (
                  <span className="listing-filter-chip">
                    <i className="fas fa-home" style={{ marginRight: '4px' }}></i>
                    {typeInput || heroType}
                    <button type="button" onClick={() => { setHeroType(''); setTypeInput(''); }} title="Clear type">
                      <i className="fas fa-times"></i>
                    </button>
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-share-filter"
                  onClick={async () => {
                    const url = window.location.href;
                    if (navigator.share) {
                      try {
                        await navigator.share({
                          title: 'Properties on TradeCall',
                          text: 'Check out these filtered properties on TradeCall',
                          url,
                        });
                        return;
                      } catch {
                        // ignore share cancel
                      }
                    }
                    try {
                      await navigator.clipboard.writeText(url);
                      setCopiedFilters(true);
                      setTimeout(() => setCopiedFilters(false), 2500);
                    } catch {
                      window.prompt('Copy this link to share with filters applied:', url);
                    }
                  }}
                  title="Share or copy link with active filters"
                  style={{
                    background: '#e6f4ea',
                    color: '#0c6253',
                    border: '1px solid #a7f3d0',
                    borderRadius: '6px',
                    padding: '6px 12px',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <i className={copiedFilters ? "fas fa-check" : "fas fa-share-alt"}></i>
                  {copiedFilters ? 'Link Copied!' : 'Share Filters'}
                </button>
                <button
                  type="button"
                  className="btn-clear-filter"
                  onClick={handleClearFilters}
                >
                  <i className="fas fa-undo"></i> Reset Filters
                </button>
              </div>
            </div>
          )}

          <div className="listings-main">

            {loading ? (
              <div style={{ textAlign: 'center', padding: '60px', color: '#6b7280' }}>
                <i className="fas fa-spinner fa-spin fa-2x" style={{ color: '#0c6253', marginBottom: '12px' }}></i>
                <div>Loading verified listings...</div>
              </div>
            ) : error ? (
              <div style={{ textAlign: 'center', padding: '40px', color: '#dc2626' }}>
                <i className="fas fa-exclamation-circle fa-2x" style={{ marginBottom: '8px' }}></i>
                <div>{error}</div>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ marginTop: '14px' }}
                  onClick={() => void fetchListings()}
                >
                  Retry
                </button>
              </div>
            ) : filteredListings.length === 0 ? (
              <div
                style={{
                  gridColumn: '1 / -1',
                  textAlign: 'center',
                  padding: '50px 24px',
                  color: '#6b7280',
                  fontSize: '16px',
                  background: '#fff',
                  borderRadius: '12px',
                  border: '1px dashed #cbd5e1'
                }}
              >
                <i className="fas fa-city" style={{ fontSize: '36px', color: '#0d7a5f', marginBottom: '14px', display: 'block' }}></i>
                {activeCity ? (
                  <div>
                    <h3 style={{ fontSize: '20px', color: '#1e293b', fontWeight: 700, marginBottom: '8px' }}>
                      Currently 0 active listings in {activeCity}
                    </h3>
                    <p style={{ color: '#64748b', maxWidth: '580px', margin: '0 auto 20px', lineHeight: 1.5 }}>
                      Be the first owner or agent to list in {activeCity}! You can also explore verified properties in nearby active cities:
                    </p>
                    <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap', marginBottom: '24px' }}>
                      {sortedBrowseCities.slice(0, 6).map((c) => (
                        <a
                          key={c.slug}
                          href={`/properties/${c.slug}`}
                          onClick={(e) => {
                            e.preventDefault();
                            onNavigate('properties-city', c.slug);
                          }}
                          style={{
                            padding: '8px 16px',
                            background: '#f0fdf4',
                            border: '1px solid #bbf7d0',
                            color: '#0c6253',
                            borderRadius: '20px',
                            fontWeight: 600,
                            textDecoration: 'none',
                            fontSize: '13px'
                          }}
                        >
                          Properties in {c.name} ({c.count})
                        </a>
                      ))}
                    </div>
                    <div>
                      <button
                        type="button"
                        onClick={() => onNavigate('post-listing')}
                        className="btn-primary"
                        style={{ padding: '12px 28px', borderRadius: '8px', fontSize: '15px', fontWeight: 700 }}
                      >
                        <i className="fas fa-plus-circle" style={{ marginRight: '8px' }}></i>
                        Post Free Listing in {activeCity}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    No listings matching your selected filters. Try broadening your search or{' '}
                    <a
                      href="#post"
                      onClick={(e) => { e.preventDefault(); onNavigate('post-listing'); }}
                      style={{ color: '#0c6253', fontWeight: 'bold' }}
                    >
                      post a new listing!
                    </a>
                  </div>
                )}
              </div>
            ) : (
              <div
                className="listings-grid"
                id="listingsGrid"
                style={{ gridTemplateColumns: viewType === 'list' ? '1fr' : '' }}
              >
                {pagedListings.map((listing) => renderListingCard(listing, viewType === 'list'))}
              </div>
            )}
            {!loading && !error && totalPages > 1 && (
              <nav className="pagination" aria-label="Pagination">
                <a
                  href={getPageUrl(Math.max(1, page - 1))}
                  className={`page-btn ${page === 1 ? 'disabled' : ''}`}
                  style={page === 1 ? { pointerEvents: 'none', opacity: 0.5 } : {}}
                  onClick={(e) => {
                    e.preventDefault();
                    if (page > 1) goToPage(page - 1);
                  }}
                  aria-label="Previous Page"
                >
                  <i className="fas fa-chevron-left"></i> Prev
                </a>
                {getPaginationItems(page, totalPages).map((item, idx) =>
                  item === '...' ? (
                    <span
                      key={`ellipsis-${idx}`}
                      style={{
                        padding: '6px 8px',
                        color: '#9ca3af',
                        fontSize: '13px',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        userSelect: 'none'
                      }}
                    >
                      &hellip;
                    </span>
                  ) : (
                    <a
                      key={item}
                      href={getPageUrl(item)}
                      className={`page-btn ${item === page ? 'active' : ''}`}
                      onClick={(e) => {
                        e.preventDefault();
                        goToPage(item);
                      }}
                      aria-current={item === page ? 'page' : undefined}
                    >
                      {item}
                    </a>
                  )
                )}
                <a
                  href={getPageUrl(Math.min(totalPages, page + 1))}
                  className={`page-btn ${page === totalPages ? 'disabled' : ''}`}
                  style={page === totalPages ? { pointerEvents: 'none', opacity: 0.5 } : {}}
                  onClick={(e) => {
                    e.preventDefault();
                    if (page < totalPages) goToPage(page + 1);
                  }}
                  aria-label="Next Page"
                >
                  Next <i className="fas fa-chevron-right"></i>
                </a>
              </nav>
            )}
          </div>
        </div>
      </section>

      {/* Batch 2 SEO Sections: Verification Policy, Hub Links, Property Types, FAQs, Contact */}
      <section style={{ background: '#f8fafc', padding: '48px 0', borderTop: '1px solid #e2e8f0' }}>
        <div className="container" style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 20px' }}>
          {activeCity ? (
            /* City Hub Sections */
            <div>
              {typeHubDef && typeHubData && typeHubData.type_slug === typeHubDef.slug && (
                <div style={{ background: '#fff', borderRadius: '12px', padding: '24px', marginBottom: '28px', border: '1px solid #e2e8f0', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                  <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#0f172a', marginBottom: '12px' }}>
                    <i className="fas fa-chart-line" style={{ color: '#0c6253', marginRight: '8px' }}></i>
                    About {typeHubData.heading}
                  </h2>
                  <p style={{ color: '#475569', fontSize: '15px', lineHeight: 1.6, margin: 0 }}>{typeHubData.intro}</p>
                </div>
              )}
              {hasCityPriceGuide && !typeHubDef && (
                <div style={{ background: '#fff', borderRadius: '12px', padding: '24px', marginBottom: '28px', border: '1px solid #e2e8f0', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
                  <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#0f172a', marginBottom: '12px' }}>
                    <i className="fas fa-chart-line" style={{ color: '#0c6253', marginRight: '8px' }}></i>
                    Price Guide for Properties in {activeCity}
                  </h2>
                  <p style={{ color: '#475569', fontSize: '15px', lineHeight: 1.6, margin: 0 }}>
                    Verified listings in {activeCity} range from <strong>{minCityPrice}</strong> up to <strong>{maxCityPrice}</strong>, with a median listing price of approximately <strong>{medCityPrice}</strong>.
                  </p>
                </div>
              )}

              <div style={{ background: '#fff', borderRadius: '12px', padding: '24px', marginBottom: '28px', border: '1px solid #e2e8f0' }}>
                <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#0f172a', marginBottom: '14px' }}>
                  Explore Property Types in {activeCity}
                </h2>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  {cityTypeHubs.map((h) => {
                    const current = h.type_slug === typeHubSlug;
                    return (
                      <a
                        key={h.type_slug}
                        href={`/properties/${h.city_slug}/${h.type_slug}`}
                        onClick={(e) => openHubPath(e, `/properties/${h.city_slug}/${h.type_slug}`)}
                        aria-current={current ? 'page' : undefined}
                        style={{
                          padding: '8px 16px',
                          background: current ? '#0c6253' : '#f0fdf4',
                          border: '1px solid #bbf7d0',
                          color: current ? '#fff' : '#0c6253',
                          borderRadius: '20px',
                          fontWeight: 600,
                          fontSize: '13px',
                          textDecoration: 'none'
                        }}
                      >
                        {h.name} in {activeCity} ({h.count})
                      </a>
                    );
                  })}
                  {[
                    { label: `Flats & Apartments in ${activeCity}`, type: 'flat' },
                    { label: `Houses & Villas in ${activeCity}`, type: 'house' },
                    { label: `Plots & Land in ${activeCity}`, type: 'plot' },
                    { label: `Commercial Properties in ${activeCity}`, type: 'commercial' },
                    { label: `Agricultural Land in ${activeCity}`, type: 'agriculture' }
                  ].filter((item) => !cityTypeHubs.some((h) => h.type === item.type)).map((item) => (
                    <button
                      key={item.type}
                      type="button"
                      onClick={() => {
                        setHeroType(item.type);
                        setTypeInput(item.label);
                        setCurrentPage(1);
                      }}
                      style={{
                        padding: '8px 16px',
                        background: '#f0fdf4',
                        border: '1px solid #bbf7d0',
                        color: '#0c6253',
                        borderRadius: '20px',
                        fontWeight: 600,
                        fontSize: '13px',
                        cursor: 'pointer'
                      }}
                    >
                      {item.label}
                    </button>
                  ))}
                  {typeHubDef && (
                    <a
                      href={`/properties/${getCitySlug(activeCity)}`}
                      onClick={(e) => openHubPath(e, `/properties/${getCitySlug(activeCity)}`)}
                      style={{ padding: '8px 16px', color: '#0c6253', fontWeight: 600, fontSize: '13px' }}
                    >
                      All properties in {activeCity}
                    </a>
                  )}
                </div>
              </div>

              {typeHubDef && typeHubData && typeHubData.type_slug === typeHubDef.slug && (
                <>
                  {typeHubData.localities.length > 0 && (
                    <div style={{ background: '#fff', borderRadius: '12px', padding: '24px', marginBottom: '28px', border: '1px solid #e2e8f0' }}>
                      <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#0f172a', marginBottom: '14px' }}>
                        Localities with {typeHubData.name} in {activeCity}
                      </h2>
                      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                        {typeHubData.localities.map((loc) => loc.path ? (
                          <a
                            key={loc.name}
                            href={loc.path}
                            onClick={(e) => openHubPath(e, loc.path as string)}
                            style={{ padding: '8px 16px', background: '#f8fafc', border: '1px solid #cbd5e1', color: '#334155', borderRadius: '20px', fontWeight: 600, fontSize: '13px', textDecoration: 'none' }}
                          >
                            {loc.name} ({loc.count})
                          </a>
                        ) : (
                          <span
                            key={loc.name}
                            style={{ padding: '8px 16px', background: '#f8fafc', border: '1px solid #e2e8f0', color: '#475569', borderRadius: '20px', fontWeight: 600, fontSize: '13px' }}
                          >
                            {loc.name} ({loc.count})
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {typeHubData.other_cities.length > 0 && (
                    <div style={{ background: '#fff', borderRadius: '12px', padding: '24px', marginBottom: '28px', border: '1px solid #e2e8f0' }}>
                      <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#0f172a', marginBottom: '14px' }}>
                        {typeHubData.name} in Other Cities
                      </h2>
                      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                        {typeHubData.other_cities.map((h) => (
                          <a
                            key={h.path}
                            href={h.path}
                            onClick={(e) => openHubPath(e, h.path)}
                            style={{ padding: '8px 16px', background: '#f8fafc', border: '1px solid #cbd5e1', color: '#334155', borderRadius: '20px', fontWeight: 600, fontSize: '13px', textDecoration: 'none' }}
                          >
                            {h.label} ({h.count})
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* City FAQs */}
              <div style={{ background: '#fff', borderRadius: '12px', padding: '28px', border: '1px solid #e2e8f0' }}>
                <h2 style={{ fontSize: '22px', fontWeight: 700, color: '#0f172a', marginBottom: '20px' }}>
                  {hubFaqs ? `Frequently Asked Questions about ${typeHubData?.heading}` : `Frequently Asked Questions about ${activeCity} Real Estate`}
                </h2>
                <div>
                  {(hubFaqs || cityFaqs).map((faq, idx) => {
                    const isOpen = openFaqIdx === idx;
                    return (
                      <div key={faq.q} style={{ borderBottom: '1px solid #e2e8f0', padding: '14px 0' }}>
                        <button
                          type="button"
                          onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                          style={{
                            width: '100%',
                            textAlign: 'left',
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: '16px',
                            fontWeight: 700,
                            color: '#1e293b',
                            padding: 0
                          }}
                        >
                          <span>{faq.q}</span>
                          <i className={`fas fa-chevron-${isOpen ? 'up' : 'down'}`} style={{ color: '#0c6253', marginLeft: '12px' }}></i>
                        </button>
                        <p style={{ display: isOpen ? 'block' : 'none', color: '#475569', fontSize: '14px', lineHeight: 1.6, margin: '10px 0 0 0' }}>
                          {faq.a}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* Homepage Sections */
            <div>
              {/* Verification & Zero Brokerage Policy */}
              <div style={{ background: '#fff', borderRadius: '16px', padding: '32px', marginBottom: '32px', border: '1px solid #e2e8f0', boxShadow: '0 2px 12px rgba(0,0,0,0.03)' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px', alignItems: 'center' }}>
                  <div>
                    <span style={{ display: 'inline-block', padding: '4px 12px', background: '#dcfce7', color: '#166534', borderRadius: '20px', fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', marginBottom: '10px' }}>
                      Verification Policy
                    </span>
                    <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', marginBottom: '10px' }}>
                      Zero Brokerage & Direct Contact Guarantee
                    </h2>
                    <p style={{ color: '#475569', fontSize: '14px', lineHeight: 1.6, margin: 0 }}>
                      TradeCall India directly connects genuine property owners, buyers, and tenants. Every listing is reviewed by our moderation team with verified owner contact details, ensuring 100% transparency with zero middleman commissions across Palwal, Faridabad, and NCR.
                    </p>
                  </div>
                  <div style={{ background: '#f8fafc', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a', marginBottom: '8px' }}>
                      <i className="fas fa-headset" style={{ color: '#0c6253', marginRight: '8px' }}></i> TradeCall India Support Desk
                    </div>
                    <div style={{ fontSize: '13px', color: '#64748b', marginBottom: '6px' }}>
                      <strong>WhatsApp / Phone:</strong> <a href="https://wa.me/919992292828" target="_blank" rel="noreferrer" style={{ color: '#0c6253', fontWeight: 600 }}>+91 9992292828</a>
                    </div>
                    <div style={{ fontSize: '13px', color: '#64748b' }}>
                      <strong>Office:</strong> Palwal, Haryana
                    </div>
                  </div>
                </div>
              </div>

              {/* City Hubs Links */}
              <div style={{ background: '#fff', borderRadius: '16px', padding: '28px', marginBottom: '32px', border: '1px solid #e2e8f0' }}>
                <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#0f172a', marginBottom: '16px' }}>
                  Explore Real Estate by City Hub
                </h2>
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  {sortedBrowseCities.filter(c => c.count >= 5).map((c) => (
                    <a
                      key={c.slug}
                      href={`/properties/${c.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate('properties-city', c.slug);
                      }}
                      style={{
                        padding: '10px 18px',
                        background: '#f0fdf4',
                        border: '1px solid #bbf7d0',
                        color: '#0c6253',
                        borderRadius: '20px',
                        fontWeight: 600,
                        textDecoration: 'none',
                        fontSize: '14px'
                      }}
                    >
                      Properties in {c.name} ({c.count} listings)
                    </a>
                  ))}
                  <a
                    href="/cities"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('cities');
                    }}
                    style={{
                      padding: '10px 18px',
                      background: '#e0f2fe',
                      border: '1px solid #bae6fd',
                      color: '#0369a1',
                      borderRadius: '20px',
                      fontWeight: 600,
                      textDecoration: 'none',
                      fontSize: '14px'
                    }}
                  >
                    View All Indian Cities →
                  </a>
                </div>
              </div>

              {/* Property Types Block */}
              <div style={{ background: '#fff', borderRadius: '16px', padding: '28px', marginBottom: '32px', border: '1px solid #e2e8f0' }}>
                <h2 style={{ fontSize: '20px', fontWeight: 700, color: '#0f172a', marginBottom: '16px' }}>
                  Popular Property Searches
                </h2>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  {typeHubLinks.slice(0, 18).map((h) => (
                    <a
                      key={`${h.city_slug}-${h.type_slug}`}
                      href={`/properties/${h.city_slug}/${h.type_slug}`}
                      onClick={(e) => openHubPath(e, `/properties/${h.city_slug}/${h.type_slug}`)}
                      style={{
                        padding: '8px 16px',
                        background: '#f8fafc',
                        border: '1px solid #cbd5e1',
                        color: '#334155',
                        borderRadius: '20px',
                        fontWeight: 600,
                        fontSize: '13px',
                        textDecoration: 'none'
                      }}
                    >
                      {h.name} in {h.city} ({h.count})
                    </a>
                  ))}
                  {typeHubLinks.length === 0 && [
                    { label: 'Flats & Apartments', type: 'flat' },
                    { label: 'Houses & Villas', type: 'house' },
                    { label: 'Residential Plots', type: 'plot' },
                    { label: 'Commercial Shops & Offices', type: 'commercial' },
                    { label: 'Agricultural & Farm Land', type: 'agriculture' }
                  ].map((item) => (
                    <button
                      key={item.type}
                      type="button"
                      onClick={() => {
                        setHeroType(item.type);
                        setTypeInput(item.label);
                        setCurrentPage(1);
                      }}
                      style={{
                        padding: '8px 16px',
                        background: '#f8fafc',
                        border: '1px solid #cbd5e1',
                        color: '#334155',
                        borderRadius: '20px',
                        fontWeight: 600,
                        fontSize: '13px',
                        cursor: 'pointer'
                      }}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Homepage FAQ */}
              <div style={{ background: '#fff', borderRadius: '16px', padding: '32px', border: '1px solid #e2e8f0', boxShadow: '0 2px 12px rgba(0,0,0,0.03)' }}>
                <h2 style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', marginBottom: '20px' }}>
                  Frequently Asked Questions
                </h2>
                <div>
                  {HOMEPAGE_FAQS.map((faq, idx) => {
                    const isOpen = openFaqIdx === idx;
                    return (
                      <div key={faq.q} style={{ borderBottom: '1px solid #e2e8f0', padding: '16px 0' }}>
                        <button
                          type="button"
                          onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                          style={{
                            width: '100%',
                            textAlign: 'left',
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: '16px',
                            fontWeight: 700,
                            color: '#1e293b',
                            padding: 0
                          }}
                        >
                          <span>{faq.q}</span>
                          <i className={`fas fa-chevron-${isOpen ? 'up' : 'down'}`} style={{ color: '#0c6253', marginLeft: '12px' }}></i>
                        </button>
                        {isOpen && (
                          <p style={{ marginTop: '12px', color: '#475569', fontSize: '14px', lineHeight: 1.6, margin: '12px 0 0 0' }}>
                            {faq.a}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
