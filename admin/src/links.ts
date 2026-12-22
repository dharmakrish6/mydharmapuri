/** Link to a business's page in the admin (#/place/{id}), optionally a section of it (edit, payments). */
export const placeHref = (id: string, section?: 'edit' | 'payments') =>
  `#/place/${encodeURIComponent(id)}${section ? `/${section}` : ''}`;
