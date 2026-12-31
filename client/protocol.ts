type Field = { name: string; type: string; required?: boolean }
type Signature = { parameters: Field[]; structures: Record<string, Field[]> }
type Reply = Signature & {
  version: number
  templates: { name: string; kind: string }[]
  payload: unknown
  json: string
}
export type Arguments = Record<string, unknown>
export type Request = (method: string, params: object) => Promise<unknown>

export async function inspect(request: Request, textDocument: {uri: string; version: number},
                              selected: string | undefined, values: Map<string, Arguments>) {
  async function query(method: string, extra: object = {}) {
    const reply = await request('dcl/' + method, {textDocument, ...extra}) as Reply
    if (reply.version !== textDocument.version) throw Error('Stale DC Lang response')
    return reply
  }
  const {templates} = await query('templates')
  if (!templates.length) throw Error('Add a message or modal to preview components.')
  const template = templates.find(t => t.name === selected)?.name ?? templates[0].name
  const {parameters, structures} = await query('parameters', {template})
  let budget = 2048
  function sample({name, type}: Field, depth = 0): unknown {
    if (depth > 32 || --budget < 0) return ''
    if (type.startsWith('List<')) return [sample({name,type:type.slice(5,-1)},depth+1)]
    if (Object.hasOwn(structures,type))
      return Object.fromEntries(structures[type].map(f => [f.name,sample(f,depth+1)]))
    switch (type) {
      case 'Int': case 'Float': case 'Timestamp': return 0
      case 'Bool': return false
      case 'ChannelType': return 'TEXT'
      case 'User': case 'Role': case 'Category': case 'Channel': case 'Mentionable':
        return {type:type === 'Mentionable' ? 'user' : type.toLowerCase(),id:'1'}
      default: return name
    }
  }
  const args = values.get(template) ?? Object.fromEntries(parameters.filter(f => f.required).map(f => [f.name,sample(f)]))
  return {templates,template,parameters,args,
    preview: async () => (await query('preview',{template,args})).payload,
    render: async () => (await query('render',{template,args})).payload,
    exportJson: async () => (await query('exportJson',{template,args})).json}
}
