import assert from 'node:assert/strict';

const base = process.env.LOKAMA_TEST_API || 'http://127.0.0.1:8080/api/v1';
async function get(path, status = 200) {
  const response = await fetch(base + path);
  const body = await response.json();
  assert.equal(response.status, status, path);
  return body;
}

for (const sort of ['name', 'newest']) {
  const all = [];
  let cursor = '';
  do {
    const params = new URLSearchParams({ sort });
    if (cursor) params.set('cursor', cursor);
    const result = await get('/businesses?' + params);
    assert.ok(result.data.length <= 20);
    all.push(...result.data);
    cursor = result.meta.next_cursor || '';
    assert.ok(all.length <= 10000, 'Pagination must terminate');
  } while (cursor);
  assert.equal(new Set(all.map(item => item.slug)).size, all.length, 'Pages must not overlap');
  for (let index = 1; index < all.length; index++) {
    if (sort === 'name') assert.ok(all[index - 1].name.toLowerCase() <= all[index].name.toLowerCase());
    else assert.ok(Date.parse(all[index - 1].created_at) >= Date.parse(all[index].created_at));
  }
  for (const item of all) {
    assert.ok(Number.isInteger(item.product_count) && item.product_count >= 0);
    assert.ok(Number.isInteger(item.partner_count) && item.partner_count >= 0);
    assert.equal(typeof item.open_for_partnership, 'boolean');
  }
  if (all.length) {
    const sample = all[0];
    const products = await get('/products/public?' + new URLSearchParams({ business: sample.slug }));
    if (!products.meta.next_cursor) assert.equal(sample.product_count, products.data.length);
    const filtered = await get('/businesses?' + new URLSearchParams({ city: sample.city, category: sample.category, sort }));
    assert.ok(filtered.data.every(item => item.city.toLowerCase() === sample.city.toLowerCase() && item.category === sample.category));
  }
  console.log(`Directory ${sort}: ${all.length} profiles, consistent counts and pagination.`);
}
const cities = await get('/discovery/cities');
assert.ok(Array.isArray(cities.data));
assert.equal(new Set(cities.data.map(city => city.toLowerCase())).size, cities.data.length);
await get('/businesses?sort=unsupported', 400);
console.log('City choices and invalid sort verified.');
