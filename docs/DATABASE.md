# Database

SQLite file at `DB_PATH` (default `./data/hisaab.db`; in Docker `/app/data/hisaab.db` on the `hisaab-data` volume). Created and seeded automatically on first start. Schema lives in `src/db.js`.

## Tables
### users
| column | type | notes |
|---|---|---|
| id | INTEGER PK | |
| name | TEXT | |
| phone | TEXT UNIQUE | 10 digits, login id |
| pin_hash | TEXT | `salt:scrypt-hash`, never the PIN |
| role | TEXT | `worker` / `certifier` / `admin` |
| lang | TEXT | `hi` / `mr` / `en` |
| is_demo | INTEGER | 1 for seeded demo users |
| created_at | TEXT | ISO time |

### contractors
Shared across workers so co-worker logs can be matched. `id, name, site_name, lat, lng, created_at`. New names spoken by workers are fuzzy-matched first ("Sharmaji", "Sharma seth" → Sharma ji), then created.

### entries (append-only)
| column | notes |
|---|---|
| id, worker_id | |
| kind | `work` or `payment` (e.g. "Sharma ji ne 1000 diye") |
| work_date | YYYY-MM-DD (India date) |
| contractor_id, site_id | site = contractor's site for now |
| start_time, end_time, hours, half_day, work_type | |
| amount_promised, amount_paid, kharchi | rupees, integers |
| transcript, lang, source | what was said; `voice` or `tap` |
| lat, lng, geo_match | location at log time (optional); match = within 400 m of the site |
| corrects_id | points at the entry this one replaces |
| confirmed_by_contractor | for the roadmap's weekly confirmation |
| prev_hash, hash | SHA-256 chain per worker |
| created_at | |
Indexes: `(worker_id, id)`, `(contractor_id, work_date)`.

### shares
`token` (random 18 bytes, base64url), `worker_id`, `audience` (`gram_sevak` / `contractor` / `union_ngo` / `labour_office`), `created_at`, `expires_at` (30 days), `verified_by`, `verified_at`, `verifier_note`.

### audit_log
`user_id, action, detail, created_at`: signup, login, failed login, entry saved, share created, record verified, seed.

## Derived values (not stored)
- **Dues** per contractor = Σ promised − Σ paid − Σ kharchi over effective entries (corrected entries excluded).
- **Work days** = distinct `work_date` of `work` entries in the last 365 days.
- **Trust level** per entry from `geo_match` and other workers' entries at the same contractor + date.

## Reset the demo data
Stop the app, then delete the database file (`data/hisaab.db*`, or `docker compose down -v` for the Docker volume). It's re-created and re-seeded on next start. Ask the owner before doing this on any real deployment.
