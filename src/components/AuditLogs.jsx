import { useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { Search, Calendar, FileText, Clock, AlertCircle, RefreshCw, Filter, Database } from 'lucide-react';
import { formatDateTime, toDatePart } from '../utils/date';

const AuditLogs = () => {
    const { isAdmin } = useAuth();
    const [logs, setLogs] = useState([]);
    const [totalCount, setTotalCount] = useState(0);
    const [loading, setLoading] = useState(false);

    // Inicia com histórico amplo para permitir análise de datas anteriores
    const [startDate, setStartDate] = useState('2024-01-01');
    const [endDate, setEndDate] = useState(() => new Date().toISOString().split('T')[0]);
    const [limit, setLimit] = useState(5000);
    const [searchTerm, setSearchTerm] = useState('');

    const fetchLogs = useCallback(async (start = startDate, end = endDate, max = limit) => {
        try {
            setLoading(true);
            const data = await api.logs.list({
                startDate: start || undefined,
                endDate: end || undefined,
                limit: max
            });

            const list = Array.isArray(data) ? data : (data?.data || []);
            setLogs(list);
            setTotalCount(data?.totalCount ?? list.length);
        } catch (error) {
            console.error('Erro ao buscar logs:', error);
        } finally {
            setLoading(false);
        }
    }, [startDate, endDate, limit]);

    useEffect(() => {
        fetchLogs(startDate, endDate, limit);
    }, [fetchLogs]);

    const handleApplyPeriod = (days) => {
        const end = new Date().toISOString().split('T')[0];
        let start = '2024-01-01';

        if (days === 'all') {
            start = '2024-01-01';
        } else if (days === 'year') {
            start = `${new Date().getFullYear()}-01-01`;
        } else if (typeof days === 'number') {
            const d = new Date();
            d.setDate(d.getDate() - days);
            start = d.toISOString().split('T')[0];
        }

        setStartDate(start);
        setEndDate(end);
        fetchLogs(start, end, limit);
    };

    // Filtro instantâneo no cliente para a busca por texto
    const filteredLogs = logs.filter(log => {
        const s = searchTerm.trim().toLowerCase();
        if (!s) return true;

        const created = log.created_at ? formatDateTime(log.created_at) : '';
        const dataIn = `${created} ${log.usuario_email || ''} ${log.acao || ''} ${log.modulo || ''} ${log.detalhes || ''} ${log.terminal || ''}`.toLowerCase();

        return dataIn.includes(s);
    });

    const getActionBadgeStyle = (acao) => {
        const act = String(acao || '').toLowerCase();
        if (act.includes('login')) {
            return { backgroundColor: '#dbeafe', color: '#1e40af', border: '1px solid #bfdbfe' };
        }
        if (act.includes('exclus') || act.includes('cancel')) {
            return { backgroundColor: '#fee2e2', color: '#991b1b', border: '1px solid #fecaca' };
        }
        if (act.includes('altera') || act.includes('edit')) {
            return { backgroundColor: '#fef3c7', color: '#92400e', border: '1px solid #fde68a' };
        }
        if (act.includes('inclus') || act.includes('cadast') || act.includes('salv')) {
            return { backgroundColor: '#dcfce7', color: '#166534', border: '1px solid #bbf7d0' };
        }
        return { backgroundColor: 'var(--input-bg)', color: 'var(--text-color)', border: '1px solid var(--border-color)' };
    };

    if (!isAdmin) {
        console.warn("Aviso: Usuário não identificado como Admin. Se os logs não aparecerem, verifique as permissões no Supabase.");
    }

    return (
        <div className="main-content-layout" style={{ flexDirection: 'column', gap: '20px' }}>
            <div className="form-section" style={{ borderRadius: '12px', maxWidth: '1400px', margin: '0 auto', width: '100%', padding: '24px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '15px', marginBottom: '20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                        <div style={{ backgroundColor: '#2563eb', padding: '12px', borderRadius: '12px', color: 'white' }}>
                            <FileText size={24} />
                        </div>
                        <div>
                            <h2 style={{ margin: 0, fontSize: '1.4rem' }}>Logs de Auditoria do Sistema</h2>
                            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                                Consulta completa com suporte a todas as datas registradas no banco de dados.
                            </p>
                        </div>
                    </div>

                    {/* Botões de Período Rápido */}
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <button
                            type="button"
                            className="btn-action btn-secondary"
                            style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                            onClick={() => handleApplyPeriod(15)}
                        >
                            Últimos 15 dias
                        </button>
                        <button
                            type="button"
                            className="btn-action btn-secondary"
                            style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                            onClick={() => handleApplyPeriod(30)}
                        >
                            Últimos 30 dias
                        </button>
                        <button
                            type="button"
                            className="btn-action btn-secondary"
                            style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                            onClick={() => handleApplyPeriod(90)}
                        >
                            Últimos 90 dias
                        </button>
                        <button
                            type="button"
                            className="btn-action btn-secondary"
                            style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                            onClick={() => handleApplyPeriod('all')}
                        >
                            Todo o Histórico
                        </button>
                    </div>
                </div>

                {/* Filtros */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'flex-end', backgroundColor: 'var(--input-bg)', padding: '18px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                    <div className="input-group" style={{ marginBottom: 0 }}>
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.8rem', fontWeight: 600 }}>Desde:</label>
                        <input
                            type="date"
                            className="input-field"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                        />
                    </div>

                    <div className="input-group" style={{ marginBottom: 0 }}>
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.8rem', fontWeight: 600 }}>Até:</label>
                        <input
                            type="date"
                            className="input-field"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                        />
                    </div>

                    <div className="input-group" style={{ marginBottom: 0 }}>
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.8rem', fontWeight: 600 }}>Limite Registros:</label>
                        <select
                            className="input-field"
                            value={limit}
                            onChange={(e) => {
                                const val = Number(e.target.value);
                                setLimit(val);
                                fetchLogs(startDate, endDate, val);
                            }}
                            style={{ minWidth: '130px' }}
                        >
                            <option value={1000}>1.000 logs</option>
                            <option value={2500}>2.500 logs</option>
                            <option value={5000}>5.000 logs</option>
                            <option value={10000}>10.000 logs</option>
                        </select>
                    </div>

                    <div className="input-group" style={{ marginBottom: 0, flex: '1 1 240px' }}>
                        <label style={{ display: 'block', marginBottom: '6px', fontSize: '0.8rem', fontWeight: 600 }}>Busca Geral (filtrar na lista):</label>
                        <input
                            type="text"
                            className="input-field"
                            placeholder="Pesquise por usuário, módulo, ação ou detalhes..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>

                    <button
                        type="button"
                        className="btn-action btn-primary"
                        onClick={() => fetchLogs(startDate, endDate, limit)}
                        disabled={loading}
                        style={{ height: '38px', padding: '0 20px', display: 'flex', alignItems: 'center', gap: '8px' }}
                    >
                        <RefreshCw size={16} className={loading ? 'spinner' : ''} />
                        {loading ? 'Consultando...' : 'Atualizar'}
                    </button>
                </div>

                {/* Resumo de Contagem */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '14px', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                    <Database size={15} />
                    <span>
                        Exibindo <strong>{filteredLogs.length}</strong> registro(s)
                        {searchTerm && ` (filtrados de ${logs.length})`}
                        {totalCount > 0 && ` — total de ${totalCount} logs no período de ${startDate} até ${endDate}`}.
                    </span>
                </div>
            </div>

            {/* Tabela de Logs */}
            <div className="form-section" style={{ padding: 0, borderRadius: '12px', maxWidth: '1400px', margin: '0 auto', width: '100%', overflow: 'hidden' }}>
                <div className="table-container" style={{ maxHeight: '65vh', overflowY: 'auto' }}>
                    <table className="data-table" style={{ width: '100%', tableLayout: 'fixed', borderCollapse: 'collapse' }}>
                        <colgroup>
                            <col style={{ width: '160px' }} />
                            <col style={{ width: '220px' }} />
                            <col style={{ width: '160px' }} />
                            <col style={{ width: '130px' }} />
                            <col style={{ width: 'auto' }} />
                        </colgroup>
                        <thead>
                            <tr style={{ position: 'sticky', top: 0, zIndex: 2, background: 'var(--input-bg)' }}>
                                <th style={{ padding: '12px 14px' }}>Data / Hora</th>
                                <th style={{ padding: '12px 14px' }}>Usuário</th>
                                <th style={{ padding: '12px 14px' }}>Módulo</th>
                                <th style={{ padding: '12px 14px' }}>Ação</th>
                                <th style={{ padding: '12px 14px' }}>Detalhes</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading && logs.length === 0 ? (
                                <tr>
                                    <td colSpan={5} style={{ textAlign: 'center', padding: '50px', color: 'var(--text-muted)' }}>
                                        Carregando logs do sistema...
                                    </td>
                                </tr>
                            ) : filteredLogs.length === 0 ? (
                                <tr>
                                    <td colSpan={5} style={{ textAlign: 'center', padding: '50px', color: 'var(--text-muted)' }}>
                                        Nenhum log encontrado para o período ou termo pesquisado.
                                    </td>
                                </tr>
                            ) : (
                                filteredLogs.map((log) => (
                                    <tr key={log.id || `${log.created_at}-${log.usuario_email}`}>
                                        <td style={{ fontSize: '0.8rem', padding: '10px 14px', whiteSpace: 'nowrap' }}>
                                            {log.created_at ? formatDateTime(log.created_at) : '-'}
                                        </td>
                                        <td style={{ fontSize: '0.82rem', padding: '10px 14px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={log.usuario_email}>
                                            {log.usuario_email}
                                        </td>
                                        <td style={{ fontSize: '0.82rem', padding: '10px 14px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={log.modulo}>
                                            {log.modulo || '-'}
                                        </td>
                                        <td style={{ padding: '10px 14px' }}>
                                            <span style={{
                                                padding: '3px 8px',
                                                borderRadius: '6px',
                                                fontSize: '0.74rem',
                                                fontWeight: 600,
                                                display: 'inline-block',
                                                ...getActionBadgeStyle(log.acao)
                                            }}>
                                                {log.acao}
                                            </span>
                                        </td>
                                        <td style={{ fontSize: '0.82rem', padding: '10px 14px', wordBreak: 'break-word' }} title={log.detalhes}>
                                            {log.detalhes || '-'}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default AuditLogs;
