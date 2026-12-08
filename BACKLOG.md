# Backlog · Conexão Segura

Ideias aprovadas para depois. Atualizado em 07/12/2026.

## APR e Permissão de Trabalho (PT)
Hoje: "PDF para assinatura" gera a folha com linhas em branco; a equipe assina no papel e a via fica na área (NR-33/NR-35).

1. **Assinatura no celular** — cada executante, emitente, supervisor e vigia assina na tela do celular do técnico (mesmo componente da entrega de EPI), funcionando offline. O PDF sai com as assinaturas embutidas para imprimir a via da área já assinada.
2. **QR code na via impressa** — o PDF traz um QR code que abre a APR/PT no sistema, com status (aberta/encerrada) e assinaturas, para conferência na fiscalização.
3. **Foto da via assinada** — botão para fotografar a folha assinada no papel e anexar ao registro, para o arquivo.

## Cobrança
- Automatizar a liberação pela Kiwify (webhook de venda/renovação → paid_until), em vez do clique "Pagou +30 dias".
- Código do Asaas pronto e desligado (supabase/functions/asaas-*); ligar com VITE_BILLING_PROVIDER=asaas se um dia trocar.

## Infra
- Supabase Pro quando entrar o primeiro cliente pagante (backup diário e sem pausa por inatividade).
- Domínio próprio (ex.: conexaosegura.com.br) apontando para o Cloudflare Pages.
