import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabase = url && key ? createClient(url, key, {
  // 메일의 로그인 링크를 누르면 주소 뒤 #access_token=… 으로 돌아온다. 그걸 읽어 로그인한다.
  auth: { detectSessionInUrl: true, flowType: 'implicit' }
}) : null;

const table = () => supabase.from('place_libraries');

export const remotePlaces = {
  async read(owner) {
    const { data, error } = await table().select('places,revision').eq('owner', owner).maybeSingle();
    if (error) throw error;
    return data;
  },

  async write(owner, revision, places) {
    if (revision === undefined) {
      const { error } = await table().insert({ owner, places });
      if (error?.code === '23505') return false;
      if (error) throw error;
      return true;
    }
    const { data, error } = await table().update({ places, revision: revision + 1 })
      .eq('owner', owner).eq('revision', revision).select('revision').maybeSingle();
    if (error) throw error;
    return !!data;
  }
};
