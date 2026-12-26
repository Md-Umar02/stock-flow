import { Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Stack, TextField } from '@mui/material';
import { useState } from 'react';
import type { SubmitEvent } from 'react';
import { saveCategory } from '../../api/categories/categoriesApi';
import type { CategoryRow } from '../../api/categories/categoriesApi';
import { useSubmission } from '../../hooks/useSubmission';
interface Props { category?: CategoryRow; onClose: () => void; onSaved: (message: string) => void; }
export function CategoryDialog({ category, onClose, onSaved }: Props) {
  const { pending, error, submit } = useSubmission(); const [name, setName] = useState(category?.name ?? ''); const [description, setDescription] = useState(category?.description ?? ''); const [isActive, setIsActive] = useState(category?.isActive ?? true);
  function handleSubmit(event: SubmitEvent<HTMLFormElement>) { event.preventDefault(); void submit(async (signal) => { if (!name.trim()) throw new Error('Enter a category name.'); const message = await saveCategory(category?.id, { name: name.trim(), description: description.trim() || undefined, isActive }, signal); if (!signal.aborted) onSaved(message); }); }
  return <Dialog open fullWidth maxWidth="sm" onClose={() => !pending && onClose()} aria-labelledby="category-dialog-title"><DialogTitle id="category-dialog-title">{category ? 'Edit Category' : 'Add Category'}</DialogTitle><DialogContent dividers><Stack component="form" id="category-form" onSubmit={handleSubmit} spacing={2} sx={{ pt: 1 }}><TextField label="Category Name" value={name} onChange={(e) => setName(e.target.value)} disabled={pending} required error={Boolean(error && !name.trim())} helperText={error && !name.trim() ? error : 'Changes apply to both companies.'} inputProps={{ maxLength: 100 }} /><TextField label="Description" value={description} onChange={(e) => setDescription(e.target.value)} disabled={pending} multiline minRows={2} inputProps={{ maxLength: 191 }} /><FormControlLabel control={<Checkbox checked={isActive} onChange={(e) => setIsActive(e.target.checked)} disabled={pending} />} label="Active" /></Stack></DialogContent><DialogActions><Button onClick={onClose} disabled={pending}>Cancel</Button><Button type="submit" form="category-form" variant="contained" loading={pending}>{category ? 'Save changes' : 'Create category'}</Button></DialogActions></Dialog>;
}
