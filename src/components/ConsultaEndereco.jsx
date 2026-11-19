import React, { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '../supabaseClient';
import { X, CheckCircle, AlertTriangle, Search, Loader2 } from 'lucide-react';

const Toast = ({ message, type, onClose }) => {
    useEffect(() => {
        const timer = setTimeout(onClose, 3000);
        return () => clearTimeout(timer);
    }, [onClose]);

    return (
        <div className={`toast toast-${type}`}>
            {type === 'success' ? <CheckCircle size={18} /> : <AlertTriangle size={18} />}
            <span>{message}</span>
            <button className="toast-close" onClick={onClose}><X size={14} /></button>
        </div>
    );
};

const formatTelefones = (d) => {
    const rawList = [d.celular, d.whatsapp, d.fixo];
    const cleaned = [];

    rawList.forEach((item) => {
        if (!item) return;
        const parts = String(item).split('/');
        parts.forEach((p) => {
            const digits = p.replace(/\D/g, '');
            if (digits.length >= 8 && !cleaned.includes(digits)) {
                cleaned.push(digits);
            }
        });
    });

    return cleaned.join(' / ');
};

const formatCep = (cep) => {
    if (!cep) return '';
    return String(cep).replace(/\D/g, '');
};

const ConsultaEndereco = ({ onSelectDonor }) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const [searched, setSearched] = useState(false);
    const [selectedRowId, setSelectedRowId] = useState(null);
    const [toast, setToast] = useState(null);
    const inputRef = useRef(null);

    const showToast = useCallback((message, type = 'success') => {
        setToast({ message, type });
    }, []);

    // Busca incremental com debounce de 300ms a partir de 3 caracteres
    useEffect(() => {
        let active = true;
        const term = searchTerm.trim();

        if (term.length < 3) {
            setResults([]);
            setLoading(false);
            setSearched(false);
            return;
        }

        setLoading(true);

        const timer = setTimeout(async () => {
            try {
                const sanitizedTerm = term.replace(/[,()]/g, ' ').replace(/\s+/g, ' ').trim();
                const digits = term.replace(/\D/g, '');

                const orConditions = [
                    `endereco.ilike.%${sanitizedTerm}%`,
                    `logradouro.ilike.%${sanitizedTerm}%`,
                    `bairro.ilike.%${sanitizedTerm}%`
                ];

                if (digits.length >= 3) {
                    orConditions.push(`cep.ilike.%${digits}%`);
                }

                const { data, error } = await supabase
                    .from('doadores')
                    .select('codigo_doador, nome, endereco, logradouro, bairro, cep, celular, fixo, whatsapp')
                    .or(orConditions.join(','))
                    .order('endereco', { ascending: true })
                    .limit(100);

                if (error) throw error;
                if (!active) return;

                setResults(data || []);
                setSearched(true);
            } catch (err) {
                console.error('Erro na consulta por endereço:', err);
                if (active) {
                    showToast('Erro ao consultar banco de dados.', 'error');
                }
            } finally {
                if (active) setLoading(false);
            }
        }, 300);

        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [searchTerm, showToast]);

    const handleClear = () => {
        setSearchTerm('');
        setResults([]);
        setSearched(false);
        setSelectedRowId(null);
        if (inputRef.current) {
            inputRef.current.focus();
        }
    };

    const handleRowDoubleClick = (codigo) => {
        if (onSelectDonor && codigo) {
            onSelectDonor(codigo);
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && selectedRowId) {
            handleRowDoubleClick(selectedRowId);
        }
    };

    return (
        <div className="main-content-layout" style={{ flexDirection: 'column' }} onKeyDown={handleKeyDown}>
            {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}

            <div
                className="donor-card"
                style={{
                    maxWidth: '1440px',
                    margin: '0 auto',
                    width: '100%',
                    background: 'var(--card-bg)',
                    borderRadius: '12px',
                    boxShadow: 'var(--shadow)',
                    padding: '16px 20px',
                    border: '1px solid var(--border-color)',
                }}
            >
                {/* Caixa de Filtro */}
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '16px',
                        padding: '16px 20px',
                        background: 'var(--card-bg)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '8px',
                        marginBottom: '20px',
                        flexWrap: 'wrap',
                    }}
                >
                    <label
                        style={{
                            fontSize: '0.88rem',
                            fontWeight: 500,
                            color: 'var(--text-color)',
                            whiteSpace: 'nowrap',
                        }}
                    >
                        Endereço, bairro ou CEP:
                    </label>

                    <div style={{ position: 'relative', flex: '1 1 360px', display: 'flex', alignItems: 'center' }}>
                        <input
                            ref={inputRef}
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Digite rua, avenida, bairro ou CEP..."
                            autoFocus
                            style={{
                                width: '100%',
                                height: '38px',
                                padding: '6px 36px 6px 14px',
                                fontSize: '0.9rem',
                                color: 'var(--text-color)',
                                background: 'var(--input-bg)',
                                border: '1px solid #0d9488',
                                borderRadius: '6px',
                                outline: 'none',
                                transition: 'border-color 0.2s, box-shadow 0.2s',
                            }}
                        />
                        {searchTerm && (
                            <button
                                type="button"
                                onClick={handleClear}
                                title="Limpar campo"
                                style={{
                                    position: 'absolute',
                                    right: '10px',
                                    background: 'transparent',
                                    border: 'none',
                                    cursor: 'pointer',
                                    color: 'var(--text-muted)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    padding: '2px',
                                }}
                            >
                                <X size={16} />
                            </button>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={handleClear}
                        style={{
                            height: '38px',
                            padding: '0 24px',
                            background: 'var(--card-bg)',
                            border: '1px solid var(--border-color)',
                            borderRadius: '8px',
                            color: 'var(--text-color)',
                            fontSize: '0.88rem',
                            fontWeight: 500,
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                        }}
                    >
                        Limpar
                    </button>
                </div>

                {/* Indicador de Status / Resultados */}
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        marginBottom: '12px',
                        color: 'var(--text-muted)',
                        fontSize: '0.8rem',
                    }}
                >
                    {loading ? (
                        <>
                            <Loader2 size={15} className="spinner" style={{ animation: 'spin 1s linear infinite' }} />
                            <span>Consultando banco de dados...</span>
                        </>
                    ) : searched ? (
                        <>
                            <Search size={15} />
                            <span>
                                <strong>{results.length}</strong> doador(es) encontrado(s) {results.length === 100 && '(limitado aos primeiros 100)'}.
                            </span>
                        </>
                    ) : (
                        <>
                            <Search size={15} />
                            <span>Aguardando digitação (mínimo de 3 caracteres)...</span>
                        </>
                    )}
                </div>

                {/* Tabela de Resultados (Treeview) */}
                <div
                    className="table-container"
                    style={{
                        minHeight: '300px',
                        maxHeight: '72vh',
                        overflowY: 'auto',
                        background: 'var(--card-bg)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '8px',
                    }}
                >
                    <table
                        style={{
                            width: '100%',
                            borderCollapse: 'collapse',
                            textAlign: 'left',
                            fontSize: '0.875rem',
                        }}
                    >
                        <thead>
                            <tr
                                style={{
                                    borderBottom: '1px solid var(--border-color)',
                                    background: 'var(--input-bg)',
                                    position: 'sticky',
                                    top: 0,
                                    zIndex: 2,
                                }}
                            >
                                <th style={{ padding: '12px 16px', fontWeight: 600, color: 'var(--text-color)', width: '110px' }}>
                                    Cód. Doador
                                </th>
                                <th style={{ padding: '12px 16px', fontWeight: 600, color: 'var(--text-color)', minWidth: '220px' }}>
                                    Nome completo
                                </th>
                                <th style={{ padding: '12px 16px', fontWeight: 600, color: 'var(--text-color)', minWidth: '280px' }}>
                                    Endereço
                                </th>
                                <th style={{ padding: '12px 16px', fontWeight: 600, color: 'var(--text-color)', width: '180px' }}>
                                    Bairro
                                </th>
                                <th style={{ padding: '12px 16px', fontWeight: 600, color: 'var(--text-color)', width: '110px' }}>
                                    CEP
                                </th>
                                <th style={{ padding: '12px 16px', fontWeight: 600, color: 'var(--text-color)', width: '220px' }}>
                                    Telefone
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {!searched && !loading ? (
                                <tr>
                                    <td colSpan={6} style={{ textAlign: 'center', padding: '45px 20px', color: 'var(--text-muted)', opacity: 0.8 }}>
                                        Digite parte do endereço, bairro ou CEP para pesquisar os registros.
                                    </td>
                                </tr>
                            ) : loading && results.length === 0 ? (
                                <tr>
                                    <td colSpan={6} style={{ textAlign: 'center', padding: '45px 20px', color: 'var(--text-muted)', opacity: 0.8 }}>
                                        Consultando...
                                    </td>
                                </tr>
                            ) : searched && results.length === 0 ? (
                                <tr>
                                    <td colSpan={6} style={{ textAlign: 'center', padding: '45px 20px', color: 'var(--text-muted)', opacity: 0.8 }}>
                                        Nenhum doador encontrado para o termo informado.
                                    </td>
                                </tr>
                            ) : (
                                results.map((d) => {
                                    const isSelected = selectedRowId === d.codigo_doador;
                                    const enderecoCompleto = d.endereco || d.logradouro || '';
                                    const telefonesFormatados = formatTelefones(d);

                                    return (
                                        <tr
                                            key={d.codigo_doador}
                                            onClick={() => setSelectedRowId(d.codigo_doador)}
                                            onDoubleClick={() => handleRowDoubleClick(d.codigo_doador)}
                                            title="Clique duplo para abrir o Cadastro de Doadores"
                                            style={{
                                                cursor: 'pointer',
                                                borderBottom: '1px solid var(--border-color)',
                                                backgroundColor: isSelected ? 'rgba(13, 148, 136, 0.12)' : 'transparent',
                                                transition: 'background-color 0.12s ease',
                                            }}
                                            onMouseEnter={(e) => {
                                                if (!isSelected) {
                                                    e.currentTarget.style.backgroundColor = 'rgba(13, 148, 136, 0.05)';
                                                }
                                            }}
                                            onMouseLeave={(e) => {
                                                if (!isSelected) {
                                                    e.currentTarget.style.backgroundColor = 'transparent';
                                                }
                                            }}
                                        >
                                            <td style={{ padding: '11px 16px', color: 'var(--text-color)', fontWeight: 500 }}>
                                                {d.codigo_doador}
                                            </td>
                                            <td style={{ padding: '11px 16px', color: 'var(--text-color)', fontWeight: 600 }}>
                                                {d.nome || ''}
                                            </td>
                                            <td
                                                style={{
                                                    padding: '11px 16px',
                                                    color: 'var(--text-color)',
                                                    maxWidth: '360px',
                                                    whiteSpace: 'nowrap',
                                                    overflow: 'hidden',
                                                    textOverflow: 'ellipsis',
                                                }}
                                                title={enderecoCompleto}
                                            >
                                                {enderecoCompleto}
                                            </td>
                                            <td style={{ padding: '11px 16px', color: 'var(--text-color)' }}>
                                                {d.bairro || ''}
                                            </td>
                                            <td style={{ padding: '11px 16px', color: 'var(--text-color)' }}>
                                                {formatCep(d.cep)}
                                            </td>
                                            <td style={{ padding: '11px 16px', color: 'var(--text-color)', whiteSpace: 'nowrap' }}>
                                                {telefonesFormatados}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default ConsultaEndereco;
