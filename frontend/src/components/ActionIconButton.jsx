import { IconButton, Tooltip } from '@mui/material';
import { DeleteOutlineRounded, EditOutlined, VisibilityOutlined } from '@mui/icons-material';

const config = {
  view: { label: 'View', icon: VisibilityOutlined, color: 'info.main', hover: '#eaf4ff' },
  edit: { label: 'Edit', icon: EditOutlined, color: 'warning.main', hover: '#fff6df' },
  delete: { label: 'Delete', icon: DeleteOutlineRounded, color: 'error.main', hover: '#fff0f0' },
};

export default function ActionIconButton({ action, disabled = false, onClick }) {
  const item = config[action];
  const Icon = item.icon;
  return <Tooltip title={item.label} arrow><span><IconButton size="small" aria-label={item.label} disabled={disabled} onClick={onClick} sx={{ width: { xs: 40, sm: 34 }, height: { xs: 40, sm: 34 }, color: item.color, '&:hover': { bgcolor: item.hover }, '&.Mui-disabled': { color: 'action.disabled' } }}><Icon fontSize="small" /></IconButton></span></Tooltip>;
}
