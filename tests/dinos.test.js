const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { createEnv, ROOT } = require('./helpers');

const env = createEnv();
const dinos = env.window.DINO_DB;

describe('DINO_DB', () => {
    it('has entries', () => {
        assert.ok(dinos.length > 0);
    });

    it('every dino has required fields', () => {
        for (const d of dinos) {
            assert.ok(d.id, `missing id on ${JSON.stringify(d).slice(0, 60)}`);
            assert.ok(d.name, `missing name on ${d.id}`);
            assert.ok(d.rarity, `missing rarity on ${d.id}`);
            assert.ok(Array.isArray(d.stats), `stats not array on ${d.id}`);
            assert.ok(d.sections && typeof d.sections === 'object', `missing sections on ${d.id}`);
            assert.ok(d.images && typeof d.images === 'object', `missing images on ${d.id}`);
            assert.ok(d.external && typeof d.external === 'object', `missing external on ${d.id}`);
        }
    });

    it('all IDs are unique', () => {
        const ids = dinos.map(d => d.id);
        const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
        assert.deepStrictEqual(dupes, [], `duplicate IDs: ${dupes.join(', ')}`);
    });

    it('rarity is valid', () => {
        const valid = new Set(['common', 'rare', 'epic', 'legendary']);
        for (const d of dinos) {
            assert.ok(valid.has(d.rarity), `invalid rarity "${d.rarity}" on ${d.id}`);
        }
    });

    it('stats items have label and value strings', () => {
        for (const d of dinos) {
            for (const s of d.stats) {
                assert.ok(typeof s.label === 'string' && s.label, `bad stat label on ${d.id}`);
                assert.ok(typeof s.value === 'string', `bad stat value on ${d.id}`);
            }
        }
    });

    it('sections have description and discovery strings', () => {
        for (const d of dinos) {
            assert.ok(typeof d.sections.description === 'string' && d.sections.description.length > 0,
                `empty description on ${d.id}`);
            assert.ok(typeof d.sections.discovery === 'string' && d.sections.discovery.length > 0,
                `empty discovery on ${d.id}`);
        }
    });

    it('images.card is string and heroCandidates is array', () => {
        for (const d of dinos) {
            assert.ok(typeof d.images.card === 'string', `card not string on ${d.id}`);
            assert.ok(Array.isArray(d.images.heroCandidates), `heroCandidates not array on ${d.id}`);
        }
    });

    it('external has dinosaurPicturesUrl and paleoDinoDbUrl', () => {
        for (const d of dinos) {
            assert.ok(typeof d.external.dinosaurPicturesUrl === 'string', `missing dinosaurPicturesUrl on ${d.id}`);
            assert.ok(typeof d.external.paleoDinoDbUrl === 'string', `missing paleoDinoDbUrl on ${d.id}`);
        }
    });

    it('card image exists on disk for every dino', () => {
        const missing = [];
        for (const d of dinos) {
            const cardPath = d.images.card;
            if (cardPath.startsWith('data/images/')) {
                if (!fs.existsSync(path.join(ROOT, cardPath))) missing.push(d.id);
            }
        }
        assert.deepStrictEqual(missing, [], `card image missing for: ${missing.join(', ')}`);
    });

    it('every dino has at least 1 local image on disk', () => {
        const missing = [];
        for (const d of dinos) {
            const locals = [d.images.card, ...d.images.heroCandidates]
                .filter(p => p.startsWith('data/images/'));
            const hasAny = locals.some(p => fs.existsSync(path.join(ROOT, p)));
            if (!hasAny) missing.push(d.id);
        }
        assert.deepStrictEqual(missing, [], `no local image for: ${missing.join(', ')}`);
    });

    it('unlockOrder values are unique', () => {
        const orders = dinos.filter(d => d.unlockOrder !== undefined).map(d => d.unlockOrder);
        const dupes = orders.filter((o, i) => orders.indexOf(o) !== i);
        assert.deepStrictEqual(dupes, [], `duplicate unlockOrder: ${dupes.join(', ')}`);
    });
});
