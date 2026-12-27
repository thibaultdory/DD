import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  IconButton,
  List,
  ListItem,
  ListItemText,
  Paper,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import { BeachAccess, Delete, Edit } from '@mui/icons-material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { format, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';

import Layout from '../components/Layout/Layout';
import { vacationService } from '../services/api';
import { Vacation } from '../types';


const Vacations: React.FC = () => {
  const [vacations, setVacations] = useState<Vacation[]>([]);
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState<Date | null>(new Date());
  const [endDate, setEndDate] = useState<Date | null>(new Date());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadVacations = async () => {
    try {
      setVacations(await vacationService.getVacations());
    } catch (loadError) {
      console.error('Error loading vacations:', loadError);
      setError('Impossible de charger les vacances');
    }
  };

  useEffect(() => {
    loadVacations();
  }, []);

  const resetForm = () => {
    setTitle('');
    setStartDate(new Date());
    setEndDate(new Date());
    setEditingId(null);
    setError(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim() || !startDate || !endDate) {
      setError('Le nom et les deux dates sont requis');
      return;
    }
    if (endDate < startDate) {
      setError('La date de fin doit suivre la date de début');
      return;
    }

    const payload = {
      title: title.trim(),
      startDate: format(startDate, 'yyyy-MM-dd'),
      endDate: format(endDate, 'yyyy-MM-dd')
    };

    try {
      setLoading(true);
      setError(null);
      if (editingId) {
        await vacationService.updateVacation(editingId, payload);
      } else {
        await vacationService.createVacation(payload);
      }
      resetForm();
      await loadVacations();
    } catch (saveError) {
      console.error('Error saving vacation:', saveError);
      setError('Impossible d’enregistrer les vacances');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (vacation: Vacation) => {
    setEditingId(vacation.id);
    setTitle(vacation.title);
    setStartDate(parseISO(vacation.startDate));
    setEndDate(parseISO(vacation.endDate));
    setError(null);
  };

  const handleDelete = async (vacation: Vacation) => {
    if (!window.confirm(`Supprimer « ${vacation.title} » ?`)) return;
    try {
      setLoading(true);
      await vacationService.deleteVacation(vacation.id);
      if (editingId === vacation.id) resetForm();
      await loadVacations();
    } catch (deleteError) {
      console.error('Error deleting vacation:', deleteError);
      setError('Impossible de supprimer les vacances');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h4" gutterBottom>Vacances</Typography>
        <Typography color="text.secondary">
          Ces périodes sont affichées à titre indicatif dans l’accueil et le calendrier.
        </Typography>
      </Box>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Paper component="form" onSubmit={handleSubmit} sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>
          {editingId ? 'Modifier la période' : 'Ajouter une période'}
        </Typography>
        <TextField
          label="Nom"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          fullWidth
          required
          sx={{ mb: 2 }}
        />
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
          <DatePicker label="Début" value={startDate} onChange={setStartDate} />
          <DatePicker label="Fin" value={endDate} onChange={setEndDate} minDate={startDate || undefined} />
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: 3 }}>
          {editingId && <Button onClick={resetForm}>Annuler</Button>}
          <Button type="submit" variant="contained" disabled={loading}>
            {editingId ? 'Mettre à jour' : 'Ajouter'}
          </Button>
        </Box>
      </Paper>

      <Paper>
        <List>
          {vacations.map((vacation) => (
            <ListItem
              key={vacation.id}
              divider
              secondaryAction={
                <Box>
                  <Tooltip title="Modifier">
                    <IconButton onClick={() => handleEdit(vacation)} disabled={loading}><Edit /></IconButton>
                  </Tooltip>
                  <Tooltip title="Supprimer">
                    <IconButton onClick={() => handleDelete(vacation)} disabled={loading}><Delete /></IconButton>
                  </Tooltip>
                </Box>
              }
            >
              <BeachAccess color="info" sx={{ mr: 2 }} />
              <ListItemText
                primary={vacation.title}
                secondary={`Du ${format(parseISO(vacation.startDate), 'd MMMM yyyy', { locale: fr })} au ${format(parseISO(vacation.endDate), 'd MMMM yyyy', { locale: fr })}`}
              />
            </ListItem>
          ))}
          {vacations.length === 0 && (
            <ListItem><ListItemText primary="Aucune période de vacances" /></ListItem>
          )}
        </List>
      </Paper>
    </Layout>
  );
};

export default Vacations;
