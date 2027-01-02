import { create } from "zustand";
import { getAuthState } from "@/lib/auth-state";
import {
  addFavourite,
  clearFavourites,
  getFavourites,
  removeFavourite,
} from "@/lib/api/favourites";

// Shared favourite-id state so every heart on the page stays in sync.
// Loaded lazily on first heart render (signed-in only); toggles are
// optimistic and roll back if the API call fails.
interface FavouritesStore {
  ids: string[];
  loaded: boolean;
  loading: boolean;
  load: () => Promise<void>;
  toggle: (mealId: string) => Promise<boolean>;
  clear: () => Promise<void>;
  reset: () => void;
}

export const useFavouritesStore = create<FavouritesStore>()((set, get) => ({
  ids: [],
  loaded: false,
  loading: false,

  load: async () => {
    if (get().loaded || get().loading || !getAuthState()) return;
    set({ loading: true });
    try {
      const entries = await getFavourites();
      set({ ids: entries.map((e) => e.meal._id), loaded: true });
    } catch {
      // Backend not shipped yet / unreachable: hearts render outlined and
      // toggling will surface its own error. Mark loaded to avoid retry loops.
      set({ loaded: true });
    } finally {
      set({ loading: false });
    }
  },

  toggle: async (mealId) => {
    const wasFavourite = get().ids.includes(mealId);
    set({
      ids: wasFavourite
        ? get().ids.filter((id) => id !== mealId)
        : [...get().ids, mealId],
    });
    try {
      if (wasFavourite) await removeFavourite(mealId);
      else await addFavourite(mealId);
      return true;
    } catch {
      set({
        ids: wasFavourite
          ? [...get().ids, mealId]
          : get().ids.filter((id) => id !== mealId),
      });
      return false;
    }
  },

  clear: async () => {
    const previous = get().ids;
    set({ ids: [] });
    try {
      await clearFavourites();
    } catch (err) {
      set({ ids: previous });
      throw err;
    }
  },

  reset: () => set({ ids: [], loaded: false, loading: false }),
}));
