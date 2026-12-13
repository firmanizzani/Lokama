import assert from 'node:assert/strict';
import {test} from 'node:test';
import {streetSearchTerm,streetMatchScore} from '../../frontend/src/features/auth/street-search.ts';
test('road abbreviation and house number do not dominate the query',()=>{
 assert.equal(streetSearchTerm('Jl kaliurang no.12, Jakarta'),'Jalan kaliurang');
 assert.equal(streetSearchTerm('Jl.Kaliurang No 12'),'Jalan Kaliurang');
 assert.equal(streetSearchTerm('Jalan 17 Agustus No. 8'),'Jalan 17 Agustus');
});
test('unrelated Jakarta results are rejected for Kaliurang',()=>{
 for(const street of ['Jl. Lodan Timur','Jl. Kemang Timur XI','Jl. Pedati Timur Dalam RT 6 RW 9','Jl. TB Simatupang','Jl. Perdana Raya'])assert.ok(streetMatchScore('Jl Kaliurang no.12',street)<.72,street);
});
test('exact street ranks ahead of a longer branch and supports incomplete typing',()=>{
 assert.ok(streetMatchScore('Kaliurang','Jalan Kaliurang')>streetMatchScore('Kaliurang','Jalan Kaliurang Barat IV'));
 assert.ok(streetMatchScore('Kaliur','Jalan Kaliurang')>=.72);
 assert.ok(streetMatchScore('Kaliuragn','Jalan Kaliurang')>=.72);
});
import {streetSearchParts,streetAreaMatches} from '../../frontend/src/features/auth/street-search.ts';
test('a city typed after the house number overrides the previous city',()=>{
 const parts=streetSearchParts('jalan merdeka timur no.1b depok, Jakarta');
 assert.equal(parts.road,'jalan merdeka timur');assert.equal(parts.area,'depok');assert.equal(parts.context,'depok');assert.equal(parts.query,'jalan merdeka timur depok');
 assert.equal(streetAreaMatches(parts.context,['Ketapang','Sampang']),false);
 assert.equal(streetAreaMatches(parts.context,['Lhokseumawe','Aceh']),false);
 assert.equal(streetAreaMatches(parts.context,['Kota Depok','Jawa Barat']),true);
});
