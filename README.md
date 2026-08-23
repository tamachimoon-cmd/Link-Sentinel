# Link Sentinel

**LAB//ABERTO #006** · verificador open source de links quebrados, redirecionamentos e latência.

O Link Sentinel recebe uma URL pública, rastreia páginas internas e valida os links encontrados. O objetivo do MVP é transformar uma tarefa tediosa de QA em uma ferramenta pequena, auditável e fácil de demonstrar.

## Funcionalidades do MVP

- Rastreamento de até 20 páginas e 120 links por execução.
- Links internos e externos.
- Status HTTP, latência e destino final.
- Detecção de links quebrados (`4xx`, `5xx` e falhas de rede).
- Contagem de redirecionamentos com limite de cinco saltos.
- Filtros por quebrado, redirecionado, interno e externo.
- Exportação do relatório em JSON.
- Interface responsiva.
- Proteção básica contra SSRF: loopback, link-local e redes privadas são bloqueados por padrão.
- Cada destino de redirecionamento é revalidado antes da requisição seguinte.
- Testes com `node:test`, Docker e GitHub Actions.

## Requisitos

Node.js 20 ou superior.

```bash
npm start
```

Abra `http://localhost:3000`.

## Desenvolvimento

```bash
npm run dev
```

## Testes

```bash
npm run check
npm test
```

## API

### `GET /api/health`

Retorna o estado da aplicação.

### `POST /api/scan`

```json
{
  "url": "https://example.com",
  "maxPages": 8,
  "maxLinks": 60
}
```

## Docker

```bash
docker compose up --build
```

## Segurança e uso responsável

O projeto é destinado a QA, aprendizado e verificação de sites que você tem autorização para testar. Não implementa bypass de autenticação, CAPTCHA, WAF ou controles de acesso. Redes privadas são bloqueadas por padrão. Para testar um serviço local sob seu controle, use `ALLOW_PRIVATE_TARGETS=true` somente em ambiente local.

## Roadmap

Consulte [`docs/ROADMAP.md`](docs/ROADMAP.md).

## Contribuição

Leia [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Independência

Este é um projeto pessoal e independente para fins educacionais e de contribuição com a comunidade. Não representa, utiliza ou contém informações, códigos, processos ou propriedade intelectual de empregadores ou clientes do autor.

## Licença

MIT.
