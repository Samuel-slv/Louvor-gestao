# Gerenciar acessos ao painel (e-mails liberados)

A lista de quem pode entrar no painel fica no **banco de dados**, na tabela `authorized_emails`.
Para mexer nela, use o **Supabase → SQL Editor → New query**: cole um dos comandos abaixo, troque os dados e clique em **Run**.

Regras que valem para todos os comandos:

- O e-mail vai sempre **em letras minúsculas** e **entre aspas simples**: `'joao@gmail.com'`.
- Não precisa fazer deploy nem mexer no código. A mudança vale na hora.
- Se a pessoa **já tem conta**, o perfil dela muda sozinho. Se ainda não tem, ela recebe o perfil quando criar a conta em **Criar acesso**.

## Perfis disponíveis

| Perfil      | Nome no sistema         | O que pode fazer                                         |
|-------------|-------------------------|----------------------------------------------------------|
| `admin`     | Administrador           | Tudo, inclusive liberar acessos e mudar configurações    |
| `leader`    | Líder de louvor         | Grupos, integrantes, hinos, escalas, trocas, cancelamentos |
| `scheduler` | Responsável por escalas | Integrantes, hinos, escalas e trocas                     |

---

## 1. Ver quem está liberado

```sql
select email, full_name, role_id from public.authorized_emails order by full_name;
```

## 2. Liberar uma pessoa nova

```sql
insert into public.authorized_emails (email, full_name, role_id)
values ('email.da.pessoa@gmail.com', 'Nome da Pessoa', 'leader');
```

Depois, avise a pessoa para abrir o site, ir em **Criar acesso** e cadastrar uma senha.

## 3. Mudar o perfil de alguém

```sql
update public.authorized_emails
set role_id = 'scheduler'
where email = 'email.da.pessoa@gmail.com';
```

## 4. Corrigir o e-mail de alguém

```sql
update public.authorized_emails
set email = 'email.novo@gmail.com'
where email = 'email.antigo@gmail.com';
```

> Se a pessoa já tinha conta com o e-mail antigo, ela precisa criar uma conta nova com o e-mail novo, em **Criar acesso**.

## 5. Corrigir o nome de alguém

```sql
update public.authorized_emails
set full_name = 'Nome Certo'
where email = 'email.da.pessoa@gmail.com';
```

## 6. Tirar o acesso de alguém

```sql
delete from public.authorized_emails
where email = 'email.da.pessoa@gmail.com';
```

A pessoa perde o acesso ao painel na hora, porque o perfil dela volta para `member`. A conta dela e as escalas **não são apagadas**. Para devolver o acesso, use o comando 2 de novo.

> ⚠️ **Não tire o seu próprio e-mail** e não deixe a lista sem nenhum `admin`. Se isso acontecer, rode o comando 2 com o seu e-mail e `'admin'`.

## 7. Ver quem já criou conta e qual perfil tem

```sql
select p.full_name, p.email, p.role_id, p.active,
       (a.email is not null) as liberado
from public.profiles p
left join public.authorized_emails a on a.email = lower(p.email)
order by p.role_id, p.full_name;
```

---

## Se der erro ao rodar um comando

| Mensagem                                  | O que significa                                         |
|-------------------------------------------|---------------------------------------------------------|
| `duplicate key value violates unique constraint` | Esse e-mail já está liberado. Use o comando 3 para mudar o perfil. |
| `violates check constraint`               | O e-mail tem letra maiúscula, espaço sobrando ou não tem `@`. |
| `violates foreign key constraint`         | O perfil foi digitado errado. Use `admin`, `leader` ou `scheduler`. |
| Aparece "Success", mas nada mudou         | Não achou esse e-mail. Confira com o comando 1.         |
