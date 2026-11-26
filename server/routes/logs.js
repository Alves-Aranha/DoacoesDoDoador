import { Router } from 'express';
import pool, { generateId } from '../db.js';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const { startDate, endDate, limit = 5000 } = req.query;
    let where = [];
    let params = [];

    if (startDate) {
      where.push('created_at >= ?');
      params.push(`${startDate} 00:00:00`);
    }
    if (endDate) {
      where.push('created_at <= ?');
      params.push(`${endDate} 23:59:59`);
    }

    const whereClause = where.length ? 'WHERE ' + where.join(' AND ') : '';
    const limitInt = parseInt(limit, 10) || 5000;

    const [rows] = await pool.query(
      `SELECT * FROM logs_sistema ${whereClause} ORDER BY created_at DESC LIMIT ${limitInt}`,
      params
    );
    console.log(`GET /api/logs: ${rows.length} registros retornados`);
    res.json(rows);
  } catch (e) {
    console.error('Erro ao buscar logs:', e);
    res.status(500).json({ error: e.message });
  }
});

router.post('/', async (req, res) => {
  try {
    const { usuario_email, acao, modulo, detalhes = '', terminal } = req.body;
    const id = generateId();
    await pool.execute(
      'INSERT INTO logs_sistema (id, usuario_email, acao, modulo, detalhes, terminal) VALUES (?, ?, ?, ?, ?, ?)',
      [id, usuario_email, acao, modulo, detalhes, terminal]
    );
    res.json({ success: true, id });
  } catch (e) {
    console.error('Erro ao registrar log:', e);
    res.status(500).json({ error: e.message });
  }
});

export default router;
