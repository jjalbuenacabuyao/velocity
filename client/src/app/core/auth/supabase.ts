import { createClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment.development';

const supabase = createClient(environment.supabaseUrl, environment.publishableDefaultKey);
export default supabase;