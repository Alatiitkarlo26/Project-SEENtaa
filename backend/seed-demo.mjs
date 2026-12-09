/**
 * Project SEENta — Inventory & Activity Reset/Reseed Script
 *
 * Resets ONLY inventory & activity tables (found posts, post_photos, lost reports,
 * claims, messages, transactions, disputes, feedback, notifications, monthly blast logs)
 * while leaving ALL existing user accounts in `users` / `users.json` untouched.
 *
 * Looks up the real user IDs in the database for:
 *   - jiankarlohalatiit@iskolarngbayan.pup.edu.ph
 *   - armijhonaaviles@iskolarngbayan.pup.edu.ph
 *   - neilvenryancubaldo@iskolarngbayan.pup.edu.ph
 *
 * Usage:
 *   node seed-demo.mjs --staging   # Reset & seed local backend/data/*.json (preserves users.json)
 *   node seed-demo.mjs             # Reset & seed Supabase (uses backend/.env, preserves users table)
 *   node seed-demo.mjs --both      # Reset & seed both Supabase and local staging JSON
 */

import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
const DEMO_ITEMS_DIR = path.resolve(__dirname, '..', 'frontend', 'public', 'demo-items');

dotenv.config({ path: path.join(__dirname, '.env') });

const args = new Set(process.argv.slice(2));
const seedBoth = args.has('--both');
const forceStagingOnly = args.has('--staging');

const TARGET_EMAILS = {
  karlo: 'jiankarlohalatiit@iskolarngbayan.pup.edu.ph',
  aj: 'armijhonaaviles@iskolarngbayan.pup.edu.ph',
  neil: 'neilvenryancubaldo@iskolarngbayan.pup.edu.ph'
};

const PHOTO_FILES = {
  calculator: 'calculator.jpg',
  tumbler: 'tumbler.jpg',
  id_lanyard: 'id_lanyard.jpg',
  charger: 'charger.jpg',
  umbrella: 'umbrella.jpg',
  eyeglasses: 'eyeglasses.jpg',
  earbuds: 'earbuds.jpg',
  flashdrive: 'flashdrive.jpg',
  powerbank: 'powerbank.jpg'
};

function daysAgoIso(days) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

function daysAgoDate(days) {
  return daysAgoIso(days).slice(0, 10);
}

function resolveDemoAccountIds(existingUsers) {
  const byEmail = new Map(
    (existingUsers || []).map((u) => [String(u.email || '').toLowerCase(), u])
  );

  const fallbackStudent =
    (existingUsers || []).find((u) => u.role !== 'admin') || existingUsers?.[0];

  if (!fallbackStudent) {
    throw new Error('No existing users found in the database. Create/register accounts first.');
  }

  const resolve = (email, label) => {
    const found = byEmail.get(email.toLowerCase());
    if (found) {
      return found.id;
    }
    console.warn(`[Seed Demo] Warning: ${email} (${label}) not found; using fallback user ${fallbackStudent.email} (${fallbackStudent.id}).`);
    return fallbackStudent.id;
  };

  return {
    karloId: resolve(TARGET_EMAILS.karlo, 'Karlo'),
    ajId: resolve(TARGET_EMAILS.aj, 'AJ'),
    neilId: resolve(TARGET_EMAILS.neil, 'Neil')
  };
}

function buildInventoryDataset({ karloId, ajId, neilId }, photoUrls) {
  const foundPosts = [
    {
      id: 'found_demo_01',
      finder_id: karloId,
      item_name: 'Casio FX-991ES Plus Scientific Calculator',
      category: 'Electronics',
      description: 'Silver and black scientific calculator left under the third-row desk after Math class. Has a small blue sticker on the back cover.',
      color: 'Silver / Black',
      size: 'Standard',
      location_found: 'Main Building - Room 204',
      date_found: daysAgoDate(2),
      time_found: '14:30:00',
      condition: 'Good',
      status: 'AvailableForClaim',
      created_at: daysAgoIso(2),
      updated_at: daysAgoIso(2)
    },
    {
      id: 'found_demo_02',
      finder_id: neilId,
      item_name: 'Aquaflask 22oz Matte Black Tumbler',
      category: 'Personal Items',
      description: 'Matte black insulated tumbler with minor scratches near the base and a black rubber boot.',
      color: 'Black',
      size: '22 oz',
      location_found: 'PUP Biñan Covered Court',
      date_found: daysAgoDate(3),
      time_found: '16:15:00',
      condition: 'Good',
      status: 'AvailableForClaim',
      created_at: daysAgoIso(3),
      updated_at: daysAgoIso(3)
    },
    {
      id: 'found_demo_03',
      finder_id: karloId,
      item_name: 'PUP Student ID & Red Campus Lanyard',
      category: 'IDs & Cards',
      description: 'Student ID inside a clear acrylic holder attached to a maroon PUP lanyard, found beside the CITE printer counter.',
      color: 'Maroon',
      size: 'Standard ID',
      location_found: 'CITE Building - 1st Floor',
      date_found: daysAgoDate(4),
      time_found: '11:05:00',
      condition: 'New',
      status: 'ClaimUnderReview',
      created_at: daysAgoIso(4),
      updated_at: daysAgoIso(1)
    },
    {
      id: 'found_demo_04',
      finder_id: neilId,
      item_name: 'Lenovo 65W USB-C Laptop Charger',
      category: 'Electronics',
      description: 'Black Lenovo USB-C power adapter with velcro cable tie left plugged into the wall outlet.',
      color: 'Black',
      size: 'Medium',
      location_found: 'CITE Computer Laboratory 2',
      date_found: daysAgoDate(7),
      time_found: '17:40:00',
      condition: 'Good',
      status: 'Reunited',
      created_at: daysAgoIso(7),
      updated_at: daysAgoIso(5)
    },
    {
      id: 'found_demo_05',
      finder_id: ajId,
      item_name: 'Black Rectangular Eyeglasses with Gray Hard Case',
      category: 'Personal Items',
      description: 'Matte black rectangular prescription eyeglasses found inside a dark gray woven hard case on the quiet study table.',
      color: 'Black / Gray',
      size: 'Standard',
      location_found: 'PUP Biñan Library - Reading Area',
      date_found: daysAgoDate(1),
      time_found: '13:20:00',
      condition: 'Good',
      status: 'AvailableForClaim',
      created_at: daysAgoIso(1),
      updated_at: daysAgoIso(1)
    },
    {
      id: 'found_demo_06',
      finder_id: karloId,
      item_name: 'White Wireless Earbuds Charging Case',
      category: 'Electronics',
      description: 'Compact glossy white wireless earbuds charging case left on the armrest of a lecture chair.',
      color: 'White',
      size: 'Pocket',
      location_found: 'Main Building - Room 302',
      date_found: daysAgoDate(1),
      time_found: '15:45:00',
      condition: 'Good',
      status: 'AvailableForClaim',
      created_at: daysAgoIso(1),
      updated_at: daysAgoIso(1)
    },
    {
      id: 'found_demo_07',
      finder_id: neilId,
      item_name: 'Silver 64GB USB Flash Drive with Blue Keyloop',
      category: 'Electronics',
      description: 'Brushed silver metal USB flash drive attached to a small blue woven keyloop, left plugged into PC-14.',
      color: 'Silver / Blue',
      size: 'Small',
      location_found: 'CITE Computer Laboratory 1',
      date_found: daysAgoDate(2),
      time_found: '10:50:00',
      condition: 'New',
      status: 'AvailableForClaim',
      created_at: daysAgoIso(2),
      updated_at: daysAgoIso(2)
    },
    {
      id: 'found_demo_08',
      finder_id: ajId,
      item_name: 'Navy 10000mAh Slim Powerbank with USB Cable',
      category: 'Electronics',
      description: 'Dark navy slim portable powerbank with a short coiled black braided USB charging cable left on the concrete bench.',
      color: 'Navy Blue',
      size: 'Medium',
      location_found: 'PUP Biñan Quadrangle Bench',
      date_found: daysAgoDate(3),
      time_found: '17:05:00',
      condition: 'Good',
      status: 'AvailableForClaim',
      created_at: daysAgoIso(3),
      updated_at: daysAgoIso(3)
    }
  ];

  const postPhotos = [
    {
      id: 'photo_demo_01',
      post_id: 'found_demo_01',
      photo_url: photoUrls.calculator,
      is_primary: true,
      created_at: daysAgoIso(2)
    },
    {
      id: 'photo_demo_02',
      post_id: 'found_demo_02',
      photo_url: photoUrls.tumbler,
      is_primary: true,
      created_at: daysAgoIso(3)
    },
    {
      id: 'photo_demo_03',
      post_id: 'found_demo_03',
      photo_url: photoUrls.id_lanyard,
      is_primary: true,
      created_at: daysAgoIso(4)
    },
    {
      id: 'photo_demo_04',
      post_id: 'found_demo_04',
      photo_url: photoUrls.charger,
      is_primary: true,
      created_at: daysAgoIso(7)
    },
    {
      id: 'photo_demo_05',
      post_id: 'found_demo_05',
      photo_url: photoUrls.eyeglasses,
      is_primary: true,
      created_at: daysAgoIso(1)
    },
    {
      id: 'photo_demo_06',
      post_id: 'found_demo_06',
      photo_url: photoUrls.earbuds,
      is_primary: true,
      created_at: daysAgoIso(1)
    },
    {
      id: 'photo_demo_07',
      post_id: 'found_demo_07',
      photo_url: photoUrls.flashdrive,
      is_primary: true,
      created_at: daysAgoIso(2)
    },
    {
      id: 'photo_demo_08',
      post_id: 'found_demo_08',
      photo_url: photoUrls.powerbank,
      is_primary: true,
      created_at: daysAgoIso(3)
    }
  ];

  const lostReports = [
    {
      id: 'lost_demo_01',
      user_id: ajId,
      item_name: 'Casio FX-991ES Plus Calculator',
      category: 'Electronics',
      description: 'Left my scientific calculator in Room 204 after afternoon lecture; has initials A.A. faintly written inside the slide cover.',
      color: 'Silver / Black',
      size: 'Standard',
      last_known_location: 'Main Building - Room 204',
      date_lost: daysAgoDate(2),
      photo_url: photoUrls.calculator,
      status: 'Active',
      created_at: daysAgoIso(2)
    },
    {
      id: 'lost_demo_02',
      user_id: neilId,
      item_name: 'Black Automatic Folding Umbrella',
      category: 'Personal Items',
      description: 'Plain black 8-rib folding umbrella with a wrist strap, misplaced near the campus canteen entrance.',
      color: 'Black',
      size: 'Compact',
      last_known_location: 'PUP Biñan Canteen Area',
      date_lost: daysAgoDate(5),
      photo_url: photoUrls.umbrella,
      status: 'Active',
      created_at: daysAgoIso(5)
    },
    {
      id: 'lost_demo_03',
      user_id: ajId,
      item_name: 'Lenovo 65W USB-C Charger',
      category: 'Electronics',
      description: 'Forgot my laptop charger in Computer Lab 2 after defense practice.',
      color: 'Black',
      size: 'Medium',
      last_known_location: 'CITE Computer Laboratory 2',
      date_lost: daysAgoDate(7),
      photo_url: photoUrls.charger,
      status: 'Resolved',
      created_at: daysAgoIso(7)
    },
    {
      id: 'lost_demo_04',
      user_id: karloId,
      item_name: 'Black Rectangular Eyeglasses',
      category: 'Personal Items',
      description: 'Misplaced my black rectangular eyeglasses in a dark gray fabric case after reviewing in the library.',
      color: 'Black / Gray',
      size: 'Standard',
      last_known_location: 'PUP Biñan Library - Reading Area',
      date_lost: daysAgoDate(1),
      photo_url: photoUrls.eyeglasses,
      status: 'Active',
      created_at: daysAgoIso(1)
    },
    {
      id: 'lost_demo_05',
      user_id: ajId,
      item_name: 'White Wireless Earbuds Case',
      category: 'Electronics',
      description: 'Dropped or left my white wireless earbuds charging case in Room 302 during afternoon class.',
      color: 'White',
      size: 'Pocket',
      last_known_location: 'Main Building - Room 302',
      date_lost: daysAgoDate(1),
      photo_url: photoUrls.earbuds,
      status: 'Active',
      created_at: daysAgoIso(1)
    },
    {
      id: 'lost_demo_06',
      user_id: neilId,
      item_name: 'Silver 64GB USB Flash Drive',
      category: 'Electronics',
      description: 'Contains our thesis presentation backup; has a small blue woven keyloop attached.',
      color: 'Silver / Blue',
      size: 'Small',
      last_known_location: 'CITE Computer Laboratory 1',
      date_lost: daysAgoDate(2),
      photo_url: photoUrls.flashdrive,
      status: 'Active',
      created_at: daysAgoIso(2)
    }
  ];

  const claims = [
    {
      id: 'claim_demo_01',
      post_id: 'found_demo_03',
      claimant_id: ajId,
      proof_description: 'Has a small PUP CITE sticker on the back of the acrylic case and a silver keyring clasp.',
      serial_number: '2024-00102-BN-0',
      status: 'UnderReview',
      rejection_reason: null,
      honesty_statement_agreed: true,
      reviewed_at: null,
      created_at: daysAgoIso(1)
    },
    {
      id: 'claim_demo_02',
      post_id: 'found_demo_04',
      claimant_id: ajId,
      proof_description: 'Has a green electrical tape tag wrapped 3 cm below the USB-C connector and velcro strap.',
      serial_number: 'ADLX65YLC3A',
      status: 'Approved',
      rejection_reason: null,
      honesty_statement_agreed: true,
      reviewed_at: daysAgoIso(6),
      created_at: daysAgoIso(6)
    }
  ];

  const ledgerHash = crypto
    .createHash('sha256')
    .update(`found_demo_04|claim_demo_02|${neilId}|${ajId}`)
    .digest('hex');

  const transactions = [
    {
      id: 'tx_demo_01',
      post_id: 'found_demo_04',
      claim_id: 'claim_demo_02',
      finder_id: neilId,
      claimant_id: ajId,
      campus_location: 'Main Building Lobby (Guard Post)',
      finder_confirmed: true,
      claimant_confirmed: true,
      finder_confirmed_at: daysAgoIso(5),
      claimant_confirmed_at: daysAgoIso(5),
      completed_at: daysAgoIso(5),
      ledger_hash: ledgerHash,
      created_at: daysAgoIso(6)
    }
  ];

  const messages = [
    {
      id: 'msg_demo_01',
      claim_id: 'claim_demo_02',
      sender_id: neilId,
      message_text: 'Hi! I left the charger safely with me and can hand it over at the Main Building Guard Post around 1:30 PM.',
      is_read: true,
      created_at: daysAgoIso(6)
    },
    {
      id: 'msg_demo_02',
      claim_id: 'claim_demo_02',
      sender_id: ajId,
      message_text: 'Thank you so much! See you at 1:30 PM by the Main Building Guard Post.',
      is_read: true,
      created_at: daysAgoIso(6)
    }
  ];

  const notifications = [
    {
      id: 'notif_demo_01',
      user_id: ajId,
      title: 'Potential Match Found',
      message: 'A found item "Casio FX-991ES Plus Scientific Calculator" at Main Building - Room 204 matches your lost item report.',
      type: 'MATCH',
      reference_id: 'found_demo_01',
      is_read: false,
      created_at: daysAgoIso(2)
    },
    {
      id: 'notif_demo_02',
      user_id: karloId,
      title: 'New Ownership Claim Submitted',
      message: 'A student submitted a proof-of-ownership claim for "PUP Student ID & Red Campus Lanyard".',
      type: 'CLAIM_SUBMITTED',
      reference_id: 'claim_demo_01',
      is_read: false,
      created_at: daysAgoIso(1)
    }
  ];

  const monthlyBlastLogs = [
    {
      id: 'blast_demo_2026_11',
      month_key: '2026-11',
      executed_at: '2026-11-30T15:00:00.000Z',
      trigger_type: 'Automated End-of-Month Scheduler',
      status: 'Completed',
      missing_items_count: 2,
      missing_items_summary: [
        { item_name: 'Casio FX-991ES Plus Calculator', category: 'Electronics', last_known_location: 'Main Building - Room 204' },
        { item_name: 'Black Automatic Folding Umbrella', category: 'Personal Items', last_known_location: 'PUP Biñan Canteen Area' }
      ],
      recipients_total: 3,
      emails_dispatched: 3,
      emails_failed: 0,
      mailer_mode: 'GAS_MAILER',
      created_at: '2026-11-30T15:00:00.000Z'
    }
  ];

  return {
    foundPosts,
    postPhotos,
    lostReports,
    claims,
    transactions,
    messages,
    notifications,
    monthlyBlastLogs
  };
}

async function seedLocalStaging() {
  await fs.mkdir(DATA_DIR, { recursive: true });

  const usersRaw = await fs.readFile(path.join(DATA_DIR, 'users.json'), 'utf8');
  const existingUsers = JSON.parse(usersRaw);
  const accountIds = resolveDemoAccountIds(existingUsers);

  const stagingPhotoUrls = Object.fromEntries(
    Object.entries(PHOTO_FILES).map(([key, file]) => [key, `/demo-items/${file}`])
  );
  const dataset = buildInventoryDataset(accountIds, stagingPhotoUrls);

  const photosByPost = new Map();
  for (const photo of dataset.postPhotos) {
    if (!photosByPost.has(photo.post_id)) photosByPost.set(photo.post_id, []);
    photosByPost.get(photo.post_id).push(photo);
  }

  const files = {
    'found_posts.json': dataset.foundPosts.map((f) => ({
      ...f,
      photos: photosByPost.get(f.id) || []
    })),
    'lost_reports.json': dataset.lostReports,
    'claims.json': dataset.claims.map((c) => ({ ...c, attachments: [] })),
    'transactions.json': dataset.transactions,
    'messages.json': dataset.messages,
    'disputes.json': [],
    'feedback.json': [],
    'notifications.json': dataset.notifications,
    'monthly_blast_logs.json': dataset.monthlyBlastLogs
  };

  for (const [filename, content] of Object.entries(files)) {
    await fs.writeFile(
      path.join(DATA_DIR, filename),
      JSON.stringify(content, null, 2),
      'utf8'
    );
  }

  console.log('[Seed Demo] Local staging inventory reset & seeded with item photos (users.json untouched).');
}

async function uploadDemoPhotosToSupabase(supabase) {
  const urls = {};
  for (const [key, filename] of Object.entries(PHOTO_FILES)) {
    const filePath = path.join(DEMO_ITEMS_DIR, filename);
    const buffer = await fs.readFile(filePath);
    const storagePath = `demo/${filename}`;

    const { error: uploadErr } = await supabase.storage
      .from('item-photos')
      .upload(storagePath, buffer, {
        contentType: 'image/jpeg',
        upsert: true
      });

    if (uploadErr) {
      throw new Error(`Failed uploading ${filename} to Supabase Storage: ${uploadErr.message}`);
    }

    const { data: urlData } = supabase.storage
      .from('item-photos')
      .getPublicUrl(storagePath);

    urls[key] = urlData.publicUrl;
  }
  return urls;
}

async function clearSupabaseTable(supabase, tableName, optional = false) {
  const { error } = await supabase.from(tableName).delete().neq('id', '__never_matches__');
  if (error) {
    if (optional && error.message.includes('schema cache')) {
      console.warn(`[Seed Demo] Skipping optional table ${tableName} (not created in Supabase yet).`);
      return false;
    }
    throw new Error(`Failed clearing ${tableName}: ${error.message}`);
  }
  return true;
}

async function seedSupabase() {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error('SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_KEY) must be set in backend/.env for Supabase seeding.');
  }

  const supabase = createClient(supabaseUrl, supabaseKey);

  // 1. Fetch existing user accounts without modifying them
  const { data: existingUsers, error: fetchErr } = await supabase
    .from('users')
    .select('id, email, full_name, role');

  if (fetchErr) throw new Error(`Failed fetching users: ${fetchErr.message}`);

  const accountIds = resolveDemoAccountIds(existingUsers);
  const photoUrls = await uploadDemoPhotosToSupabase(supabase);
  const dataset = buildInventoryDataset(accountIds, photoUrls);

  // 2. Clear ONLY inventory & activity tables in foreign-key safe order
  const clearOrder = [
    'notifications',
    'messages',
    'feedback_ratings',
    'dispute_attachments',
    'dispute_reports',
    'transaction_records',
    'claim_attachments',
    'proof_of_ownership_claims',
    'post_photos',
    'found_item_posts',
    'lost_item_reports',
    'monthly_blast_logs'
  ];

  for (const table of clearOrder) {
    if (table === 'monthly_blast_logs') continue;
    await clearSupabaseTable(supabase, table);
  }
  const hasMonthlyLogsTable = await clearSupabaseTable(supabase, 'monthly_blast_logs', true);

  // 3. Insert clean demo items & photos linked to existing user IDs
  const inserts = [
    ['found_item_posts', dataset.foundPosts],
    ['post_photos', dataset.postPhotos],
    ['lost_item_reports', dataset.lostReports],
    ['proof_of_ownership_claims', dataset.claims],
    ['transaction_records', dataset.transactions],
    ['messages', dataset.messages],
    ['notifications', dataset.notifications]
  ];
  if (hasMonthlyLogsTable) {
    inserts.push(['monthly_blast_logs', dataset.monthlyBlastLogs]);
  }

  for (const [table, rows] of inserts) {
    if (!rows.length) continue;
    const { error } = await supabase.from(table).insert(rows);
    if (error) throw new Error(`Failed inserting ${table}: ${error.message}`);
  }

  console.log('[Seed Demo] Supabase inventory & activity reset and seeded with photos (users table untouched).');
  console.log('  Linked IDs:', accountIds);
}

async function main() {
  const hasSupabaseCreds = Boolean(
    process.env.SUPABASE_URL &&
      (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY)
  );

  if (forceStagingOnly) {
    await seedLocalStaging();
  } else if (seedBoth) {
    await seedSupabase();
    await seedLocalStaging();
  } else if (hasSupabaseCreds) {
    await seedSupabase();
  } else {
    console.log('[Seed Demo] No Supabase credentials found in backend/.env; falling back to --staging.');
    await seedLocalStaging();
  }
}

main().catch((err) => {
  console.error('[Seed Demo] Error:', err.message);
  process.exit(1);
});
