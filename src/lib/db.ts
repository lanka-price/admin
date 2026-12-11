import Database from "better-sqlite3";
import path from "path";

// Initialize SQLite database instance pointing directly to real data/processed/lanka_price.db
const dbPath = path.resolve(process.cwd(), "../data/processed/lanka_price.db");

let dbInstance: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!dbInstance) {
    dbInstance = new Database(dbPath, { readonly: false });
    dbInstance.pragma("journal_mode = WAL");
  }
  return dbInstance;
}

export interface RealPriceRecord {
  id: number;
  date: string;
  commodity_id: number;
  commodity_name: string;
  category: string;
  market_id: number;
  market_name: string;
  district: string;
  source_id: string;
  price_type: string;
  price_low: number | null;
  price_high: number | null;
  price_avg: number;
  unit: string;
  source_pdf: string | null;
  price_change_delta: number | null;
  previous_week_average: number | null;
}

// System Stats Query
export function getSystemStats() {
  const db = getDb();
  const totalPriceCount = db.prepare("SELECT COUNT(*) as count FROM price").get() as { count: number };
  const hartiCount = db.prepare("SELECT COUNT(*) as count FROM price WHERE source_id = 'HARTI'").get() as { count: number };
  const cbslCount = db.prepare("SELECT COUNT(*) as count FROM price WHERE source_id = 'CBSL'").get() as { count: number };
  const commodityCount = db.prepare("SELECT COUNT(*) as count FROM commodity").get() as { count: number };
  const marketCount = db.prepare("SELECT COUNT(*) as count FROM market").get() as { count: number };
  const documentCount = db.prepare("SELECT COUNT(*) as count FROM source_documents").get() as { count: number };
  const latestDate = db.prepare("SELECT MAX(date) as date FROM price").get() as { date: string };

  return {
    totalPrices: totalPriceCount.count,
    hartiPrices: hartiCount.count,
    cbslPrices: cbslCount.count,
    commodities: commodityCount.count,
    markets: marketCount.count,
    documents: documentCount.count,
    latestDate: latestDate.date || "2026-08-28",
  };
}

// Paginated & Filtered Prices Query
export function getPrices(options: {
  page?: number;
  limit?: number;
  search?: string;
  market?: string;
  category?: string;
}) {
  const db = getDb();
  const page = options.page || 1;
  const limit = options.limit || 50;
  const offset = (page - 1) * limit;

  let whereClauses: string[] = [];
  let params: any[] = [];

  if (options.search) {
    whereClauses.push("(c.name LIKE ? OR m.name LIKE ? OR p.source_pdf LIKE ?)");
    const q = `%${options.search}%`;
    params.push(q, q, q);
  }

  if (options.market && options.market !== "all") {
    whereClauses.push("m.name LIKE ?");
    params.push(`%${options.market}%`);
  }

  if (options.category && options.category !== "all") {
    whereClauses.push("c.category = ?");
    params.push(options.category);
  }

  const whereSql = whereClauses.length > 0 ? "WHERE " + whereClauses.join(" AND ") : "";

  const countStmt = db.prepare(`
    SELECT COUNT(*) as total
    FROM price p
    JOIN commodity c ON p.commodity_id = c.id
    JOIN market m ON p.market_id = m.id
    ${whereSql}
  `);
  const total = (countStmt.get(...params) as { total: number }).total;

  const dataStmt = db.prepare(`
    SELECT 
      p.id,
      p.date,
      p.commodity_id,
      c.name as commodity_name,
      c.category,
      p.market_id,
      m.name as market_name,
      m.district,
      p.source_id,
      p.price_type,
      p.price_low,
      p.price_high,
      p.price_avg,
      p.unit,
      p.source_pdf,
      p.price_change_delta,
      p.previous_week_average
    FROM price p
    JOIN commodity c ON p.commodity_id = c.id
    JOIN market m ON p.market_id = m.id
    ${whereSql}
    ORDER BY p.date DESC, p.id DESC
    LIMIT ? OFFSET ?
  `);

  const records = dataStmt.all(...params, limit, offset) as RealPriceRecord[];

  return {
    records,
    total,
    page,
    totalPages: Math.ceil(total / limit),
  };
}

// Real DB Chart Data Query
export function getChartData() {
  const db = getDb();

  // Fetch top 5 markets by record count
  const marketVolume = db
    .prepare(
      `SELECT m.name as market, COUNT(*) as totalRecords, ROUND(AVG(p.price_avg), 2) as avgPriceRs 
       FROM price p JOIN market m ON p.market_id = m.id 
       GROUP BY m.id ORDER BY totalRecords DESC LIMIT 6`
    )
    .all();

  // Fetch real price trends by date for top 4 commodities across recent observation dates
  const recentDates = db
    .prepare(`SELECT DISTINCT date FROM price ORDER BY date DESC LIMIT 7`)
    .all() as { date: string }[];

  const dateList = recentDates.map((d) => d.date).reverse();

  // Query real prices for 4 key commodities (Beans, Carrot, Samba Rice, Big Onion)
  const priceTrends = dateList.map((d) => {
    const row: Record<string, any> = { date: d };

    const comms = [
      { key: "Beans", name: "Beans" },
      { key: "Carrot", name: "Carrot" },
      { key: "Samba", name: "Samba" },
      { key: "Onion", name: "Big Onion" },
    ];

    for (const c of comms) {
      const p = db
        .prepare(
          `SELECT AVG(price_avg) as avgPrice 
           FROM price p JOIN commodity comm ON p.commodity_id = comm.id 
           WHERE p.date = ? AND comm.name LIKE ?`
        )
        .get(d, `%${c.name}%`) as { avgPrice: number | null };

      row[c.key] = p && p.avgPrice ? Math.round(p.avgPrice) : null;
    }

    return row;
  });

  return {
    marketVolume,
    priceTrends,
  };
}
