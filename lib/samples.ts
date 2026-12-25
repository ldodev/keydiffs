import type { LangId } from "./languages";

export type Sample = {
  id: string;
  name: string;
  filename: string;
  lang: LangId;
  before: string;
  after: string;
};

export const SAMPLES: readonly Sample[] = [
  {
    id: "effect",
    name: "You might not need an effect",
    filename: "Cart.tsx",
    lang: "tsx",
    before: `function Cart({ items }) {
  const [total, setTotal] = useState(0)

  useEffect(() => {
    let sum = 0
    for (const item of items) {
      sum += item.price * item.quantity
    }
    setTotal(sum)
  }, [items])

  return <Checkout total={total} />
}`,
    after: `function Cart({ items }) {
  const total = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  )

  return <Checkout total={total} />
}`,
  },
  {
    id: "async",
    name: "Promises to async/await",
    filename: "user.ts",
    lang: "tsx",
    before: `function loadUser(id: string) {
  return fetch(\`/api/users/\${id}\`)
    .then((response) => response.json())
    .then((user) => {
      cache.set(id, user)
      return user
    })
    .catch((error) => report(error))
}`,
    after: `async function loadUser(id: string) {
  try {
    const response = await fetch(\`/api/users/\${id}\`)
    const user = await response.json()
    cache.set(id, user)
    return user
  } catch (error) {
    report(error)
  }
}`,
  },
  {
    id: "python",
    name: "Loop to comprehension",
    filename: "report.py",
    lang: "python",
    before: `def active_emails(users):
    emails = []
    for user in users:
        if user.is_active:
            email = user.email.lower()
            emails.append(email)
    return sorted(emails)`,
    after: `def active_emails(users):
    return sorted(
        user.email.lower()
        for user in users
        if user.is_active
    )`,
  },
  {
    id: "css",
    name: "Centre a div, finally",
    filename: "modal.css",
    lang: "css",
    before: `.modal {
  position: absolute;
  top: 50%;
  left: 50%;
  margin-top: -150px;
  margin-left: -200px;
  width: 400px;
  height: 300px;
}`,
    after: `.modal {
  position: fixed;
  inset: 0;
  margin: auto;
  width: 400px;
  height: fit-content;
}`,
  },
  {
    id: "rust",
    name: "Match to question mark",
    filename: "config.rs",
    lang: "rust",
    before: `fn load(path: &Path) -> Result<Config, Error> {
    let text = match fs::read_to_string(path) {
        Ok(text) => text,
        Err(e) => return Err(e.into()),
    };
    let config = match toml::from_str(&text) {
        Ok(config) => config,
        Err(e) => return Err(e.into()),
    };
    Ok(config)
}`,
    after: `fn load(path: &Path) -> Result<Config, Error> {
    let text = fs::read_to_string(path)?;
    let config = toml::from_str(&text)?;
    Ok(config)
}`,
  },
];
