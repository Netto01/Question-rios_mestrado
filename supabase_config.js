/**
 * ============================================================================
 * CONFIGURAÇÃO DE CONEXÃO COM O SUPABASE
 * Arquivo: supabase_config.js
 *
 * A segurança dos dados é garantida pelo Row Level Security (RLS) no banco:
 * ninguém sem login de pesquisador consegue ler ou listar respostas.
 * ============================================================================
 */
window.SUPABASE_CONFIG = {
  url: 'https://euimgifwykcmylaeqznw.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV1aW1naWZ3eWtjbXlsYWVxem53Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUzMzUzNDMsImV4cCI6MjExMDkxMTM0M30.XgBazJISUc7YwoeruCw_wmLxc5H6-yzLy-O9Cg-tvuo'
};
