# Política de segurança

O Link Sentinel faz requisições HTTP fornecidas pelo usuário, portanto SSRF é um risco central.

- Redes privadas, loopback e link-local são bloqueadas por padrão.
- Cada redirecionamento é validado novamente antes da próxima requisição.
- `ALLOW_PRIVATE_TARGETS=true` deve ser usado apenas em ambiente local controlado.
- O projeto não tenta contornar autenticação, WAF, CAPTCHA, robots ou controles de acesso.

Para relatar uma vulnerabilidade, evite issues públicas e forneça versão, impacto e passos mínimos para reprodução através dos canais privados disponibilizados pelo mantenedor no GitHub.
