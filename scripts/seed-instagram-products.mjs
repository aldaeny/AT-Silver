// Imports the AT SILVER Instagram catalogue items into Supabase.
// Run with SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD set to an admin account.
// Safe to re-run: existing rows are matched by slug and updated in place.
const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || 'https://qkjdyblchfceelnroihe.supabase.co';
const key = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || 'sb_publishable_5EoC69EauNbgjXWDINlPNw_7tU0FSjg';
const email = process.env.SEED_ADMIN_EMAIL;
const password = process.env.SEED_ADMIN_PASSWORD;

if (!email || !password) {
  console.log('[seed-instagram] skipped: SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD not set');
  process.exit(0);
}

const prices = { rings: 85000, necklaces: 115000, bracelets: 75000, earrings: 75000, sets: 165000, men: 115000 };
const descriptions = {
  rings: 'خاتم من الفضة عيار 925 بتصميم يجمع بين الأناقة والبساطة، مناسب للإطلالات اليومية والمناسبات.',
  necklaces: 'قطعة من الفضة عيار 925 بتصميم ناعم وراقٍ يبرز جمال الإطلالة، مناسبة للاستخدام اليومي والمناسبات.',
  bracelets: 'سوار من الفضة عيار 925 بتفاصيل دقيقة ولمسة عصرية أنيقة، يرافق إطلالاتك اليومية والمناسبات.',
  earrings: 'قطعة من الفضة عيار 925 بتصميم راقٍ يجمع بين النعومة واللمعان، مناسبة للاستخدام اليومي والمناسبات.',
  sets: 'طقم متناسق من الفضة عيار 925 يمنحك إطلالة متكاملة وأنيقة في المناسبات والإطلالات اليومية.',
  men: 'قطعة رجالية من الفضة عيار 925 بتصميم عصري وأنيق، مناسبة للاستخدام اليومي والمناسبات.',
};

// [image file, category, name, origin verified, original post index]
const rows = [
  ['ig-dhnzxz8t05s.jpg', 'necklaces', 'عقد تنس فضة', false, 8],
  ['ig-dhnzawktuzr.jpg', 'necklaces', 'قلادة فضة ناعمة', false, 9],
  ['ig-dhah9zwjrm9.jpg', 'sets', 'طقم فضة متناسق', false, 13],
  ['ig-dg9yxmbnpvm.jpg', 'rings', 'خاتم فضة عصري مرصع', false, 15],
  ['ig-dg45elwnxvi.jpg', 'necklaces', 'قلادة فضة ناعمة وأنيقة', false, 16],
  ['ig-dg2cos1nkbd.jpg', 'bracelets', 'سوار فضة عصري فاخر', false, 17],
  ['ig-dgp3-rsouyb.jpg', 'sets', 'طقم فضة بتفاصيل زرقاء', false, 18],
  ['ig-dgmx3oquy-6.jpg', 'necklaces', 'قلادة فضة كلاسيكية ناعمة', false, 19],
  ['ig-dgfsupooldw.jpg', 'bracelets', 'سوار فضة دائري بفراشة وردية', false, 21],
  ['ig-dgdf1wbo5_b.jpg', 'bracelets', 'معضد فضة ناعم وأنيق', false, 22],
  ['ig-dgdffoluoff.jpg', 'necklaces', 'سلسال فضة بتصميم ورقة', false, 23],
  ['ig-dgcyf68duln.jpg', 'rings', 'خاتم نسائي فضة أنيق', false, 24],
  ['ig-dgcyjkct70f.jpg', 'rings', 'خاتم نسائي فضة فاخر', false, 25],
  ['ig-dga7v4mooz2.jpg', 'rings', 'خاتم نسائي فضة مرصع', false, 26],
  ['ig-dgzthdknlvp.jpg', 'earrings', 'أقراط فضة راقية', false, 27],
  ['ig-dgx59xgtyhh.jpg', 'necklaces', 'قلادة فضة بحجر الزمرد الأخضر', false, 28],
  ['ig-dgxwq1jnrnk.jpg', 'men', 'حلقة فضة رجالي عصرية', false, 29],
  ['ig-dgxugdajaci.jpg', 'sets', 'طقم فضة فاخر', false, 30],
  ['ig-dgslq2rtgpp.jpg', 'necklaces', 'سلسال فضة ناعم وراقي', false, 31],
  ['ig-dgskdvon6jm.jpg', 'men', 'سوار رجالي فضة عصري', false, 32],
  ['ig-dgsjybtnp0t.jpg', 'rings', 'خاتم فضة بحجر لامع', false, 33],
  ['ig-dgpfsh_nkfo.jpg', 'bracelets', 'سوار فضة ناعم مرصع', false, 34],
  ['ig-35.jpg', 'men', 'خاتم فضة رجالي', false, 35],
  ['ig-36.jpg', 'necklaces', 'قلادة هلال فضة مرصعة', false, 36],
  ['ig-37.jpg', 'earrings', 'تراجي فضة أنيقة', false, 37],
  ['ig-38.jpg', 'men', 'سوار فضة رجالي فاخر', false, 38],
  ['ig-39.jpg', 'rings', 'خاتم فضة بتصميم أنيق', false, 39],
  ['ig-40.jpg', 'earrings', 'حلقة فضة نسائية', false, 40],
  ['ig-41.jpg', 'men', 'حلقة فضة رجالية', false, 41],
  ['ig-42.jpg', 'bracelets', 'سوار فضة نسائي', false, 42],
  ['ig-43.jpg', 'necklaces', 'قلادة الفراشة فضة', false, 43],
  ['ig-44.jpg', 'men', 'سوار رجالي فضة إيطالي', true, 44],
  ['ig-45.jpg', 'earrings', 'تراجي فراشة فضة', false, 45],
  ['ig-46.jpg', 'bracelets', 'معضد فضة نسائي تصميم أفعى', false, 46],
  ['ig-47.jpg', 'men', 'حلقة فضة رجالي', false, 47],
  ['ig-48.jpg', 'sets', 'طقم عقد وسوار تنس فضة', false, 48],
  ['ig-49.jpg', 'rings', 'خاتم نسائي فضة إيطالي', true, 49],
  ['ig-50.jpg', 'men', 'سوار رجالي فضة مختوم', false, 50],
  ['ig-51.jpg', 'necklaces', 'قلادة نسائية فضة إيطالية', true, 51],
  ['ig-52.jpg', 'earrings', 'تراجي نسائية فضة إيطالية', true, 52],
  ['ig-53.jpg', 'men', 'حلقة رجالية فضة', false, 53],
  ['ig-54.jpg', 'bracelets', 'سوار موناكو فضة', false, 54],
  ['ig-55.jpg', 'necklaces', 'قلادة فضة إيطالية', true, 55],
  ['ig-56.jpg', 'men', 'سوار رجالي فضة', false, 56],
  ['ig-57.jpg', 'rings', 'سولتير نسائي قطعتين', false, 57],
  ['ig-58.jpg', 'bracelets', 'سوار نجمة فضة', false, 58],
  ['ig-59.jpg', 'men', 'حلقة رجالية فضة إيطالية', true, 59],
  ['ig-60.jpg', 'bracelets', 'معضد نسائي فضة إيطالي', true, 60],
  ['ig-61.jpg', 'rings', 'خاتم نسائي فضة كلاسيكي', false, 61],
  ['ig-62.jpg', 'men', 'سوار رجالي فضة سلسلة', false, 62],
  ['ig-63.jpg', 'necklaces', 'قلادة فضة إيطالية أنيقة', true, 63],
];

const products = rows.map(([file, category, name, verified, index]) => {
  const slug = 'ig-' + file.replace(/^ig-/, '').replace(/\.jpg$/, '');
  return {
    name,
    slug,
    description: `${name} — ${descriptions[category]}`,
    price_iqd: prices[category],
    category_id: category,
    images: [`/products/instagram/${file}`],
    stock_quantity: 5,
    sku: 'AT-IG-' + String(index).padStart(2, '0'),
    origin_verified: verified,
    is_featured: false,
    is_new: false,
    is_active: true,
    img_pos: 'center',
    img_zoom: 1,
  };
});

// Story-highlight catalogue: every product item shown in the account highlights.
const highlightGroups = [
  {
    folder: 'earrings',
    category: 'earrings',
    sku: 'AT-HL-EA',
    names: [
      'أقراط فضة بتصميم فاخر', 'أقراط فضة مرصعة', 'أقراط فضة كلاسيكية', 'أقراط فضة أنيقة',
      'أقراط فضة بلمسة عصرية', 'أقراط فضة راقية', 'أقراط فضة للحفلات', 'أقراط فضة بتصميم ناعم',
      'أقراط فضة بفص لامع', 'أقراط فضة مميزة', 'أقراط فضة يومية', 'أقراط فضة بتفاصيل دقيقة',
      'أقراط فضة عصرية', 'أقراط فضة بإطلالة جذابة',
    ],
  },
  {
    folder: 'necklaces',
    category: 'necklaces',
    sku: 'AT-HL-NE',
    names: [
      'قلادة فضة مرصعة', 'قلادة فضة كلاسيكية', 'قلادة فضة ناعمة', 'قلادة فضة بلمسة أنيقة',
      'قلادة فضة مميزة', 'قلادة فضة يومية', 'قلادة فضة فاخرة', 'قلادة فضة بتصميم راقٍ',
      'قلادة فضة عصرية', 'قلادة فضة بتفاصيل دقيقة', 'قلادة فضة أنيقة', 'قلادة فضة لإطلالة مميزة',
      'قلادة فضة بلمعان هادئ',
    ],
  },
  {
    folder: 'bracelets',
    category: 'bracelets',
    sku: 'AT-HL-BR',
    names: [
      'سوار فضة مرصع', 'سوار فضة كلاسيكي', 'سوار فضة ناعم', 'سوار فضة عصري',
      'سوار فضة أنيق', 'سوار فضة فاخر', 'سوار فضة يومي', 'سوار فضة بتصميم مميز',
      'سوار فضة رقيق', 'سوار فضة بلمسة راقية', 'سوار فضة جذاب', 'سوار فضة بتفاصيل دقيقة',
      'سوار فضة أنثوي', 'سوار فضة لإطلالة مميزة',
    ],
  },
  {
    folder: 'rings',
    category: 'rings',
    sku: 'AT-HL-RI',
    skipIndexes: [5], // حُذف hl-rings-06 لأن لقطة الفيديو لا تُظهر القطعة
    names: [
      'خاتم فضة مرصع', 'خاتم فضة كلاسيكي', 'خاتم فضة ناعم', 'خاتم فضة أنيق',
      'خاتم فضة عصري', 'خاتم فضة فاخر', 'خاتم فضة يومي', 'خاتم فضة بفص لامع',
      'خاتم فضة بتصميم مميز', 'خاتم فضة رقيق', 'خاتم فضة جذاب', 'خاتم فضة بتفاصيل دقيقة',
      'خاتم فضة راقٍ', 'خاتم فضة لإطلالة أنيقة', 'خاتم فضة بلمسة عصرية', 'خاتم فضة مميز',
    ],
  },
  {
    folder: 'sets',
    category: 'sets',
    sku: 'AT-HL-SE',
    names: [
      'طقم فضة متناسق', 'طقم فضة فاخر', 'طقم فضة أنيق', 'طقم فضة مرصع',
      'طقم فضة كلاسيكي', 'طقم فضة لإطلالة مميزة',
    ],
  },
  {
    folder: 'men-rings',
    category: 'men',
    sku: 'AT-HL-MR',
    names: [
      'خاتم فضة رجالي كلاسيكي', 'خاتم فضة رجالي عصري', 'خاتم فضة رجالي مميز',
      'خاتم فضة رجالي أنيق', 'خاتم فضة رجالي فاخر', 'خاتم فضة رجالي يومي',
    ],
  },
  {
    folder: 'men-bracelets',
    category: 'men',
    sku: 'AT-HL-MB',
    names: [
      'سوار فضة رجالي كلاسيكي', 'سوار فضة رجالي عصري', 'سوار فضة رجالي مميز',
      'سوار فضة رجالي أنيق', 'سوار فضة رجالي فاخر', 'سوار فضة رجالي يومي',
    ],
  },
];
for (const group of highlightGroups) {
  group.names.forEach((name, i) => {
    if (group.skipIndexes?.includes(i)) return;
    const num = String(i + 1).padStart(2, '0');
    const slug = `hl-${group.folder}-${num}`;
    products.push({
      name,
      slug,
      description: `${name} — ${descriptions[group.category]}`,
      price_iqd: prices[group.category],
      category_id: group.category,
      images: [`/products/highlights/${slug}.jpg`],
      stock_quantity: 5,
      sku: `${group.sku}-${num}`,
      origin_verified: false,
      is_featured: false,
      is_new: false,
      is_active: true,
      img_pos: 'center',
      img_zoom: 1,
    });
  });
}

const authRes = await fetch(`${url}/auth/v1/token?grant_type=password`, {
  method: 'POST',
  headers: { apikey: key, 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password }),
});
if (!authRes.ok) throw new Error(`Admin sign-in failed (${authRes.status}): ${await authRes.text()}`);
const token = (await authRes.json()).access_token;

const upsertRes = await fetch(`${url}/rest/v1/products?on_conflict=slug`, {
  method: 'POST',
  headers: {
    apikey: key,
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates,return=minimal',
  },
  body: JSON.stringify(products),
});
if (!upsertRes.ok) throw new Error(`Product import failed (${upsertRes.status}): ${await upsertRes.text()}`);

const checkRes = await fetch(`${url}/rest/v1/products?select=slug,category_id,is_active&limit=2000`, {
  headers: { apikey: key, Authorization: `Bearer ${token}` },
});
if (!checkRes.ok) throw new Error(`Verification failed (${checkRes.status}): ${await checkRes.text()}`);
const saved = await checkRes.json();
const savedSlugs = new Set(saved.filter((p) => p.is_active).map((p) => p.slug));
const missing = products.filter((p) => !savedSlugs.has(p.slug)).map((p) => p.slug);
if (missing.length) throw new Error(`Missing after import: ${missing.join(', ')}`);

const byCategory = {};
for (const p of saved) {
  if (products.some((x) => x.slug === p.slug)) byCategory[p.category_id] = (byCategory[p.category_id] || 0) + 1;
}
console.log(`[seed-instagram] imported ${products.length} products; total active products: ${savedSlugs.size}`);
console.log('[seed-instagram] imported by category:', JSON.stringify(byCategory));
