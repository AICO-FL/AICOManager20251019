import ReactDatePicker from 'react-datepicker';
import { ja } from 'date-fns/locale';
import 'react-datepicker/dist/react-datepicker.css';
import { format } from 'date-fns';
import React, { forwardRef, useMemo, useState } from 'react';

interface DateRangePickerProps {
  startDate: Date | null;
  endDate: Date | null;
  onChange: (dates: [Date | null, Date | null]) => void;
}

const InputButton = forwardRef<HTMLButtonElement, {
  value?: string;
  onClick?: () => void;
  onClear?: () => void;
  placeholder?: string;
}>(function InputButton({ value, onClick, onClear, placeholder }, ref) {
  return (
    <div className="relative">
      <button
        type="button"
        ref={ref}
        onClick={onClick}
        className="block w-full text-left pl-3 pr-10 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white"
      >
        {value && value.trim().length > 0 ? (
          <span className="text-gray-900">{value}</span>
        ) : (
          <span className="text-gray-400">{placeholder || '期間を選択...'}</span>
        )}
      </button>
      {value && value.trim().length > 0 && (
        <button
          type="button"
          onClick={onClear}
          className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-gray-600"
          aria-label="クリア"
        >
          ×
        </button>
      )}
    </div>
  );
});

export function DateRangePicker({ startDate, endDate, onChange }: DateRangePickerProps) {
  const [isOpen, setIsOpen] = useState(false);

  const displayValue = useMemo(() => {
    if (startDate && endDate) {
      return `${format(startDate, 'yyyy/MM/dd')} - ${format(endDate, 'yyyy/MM/dd')}`;
    }
    if (startDate && !endDate) {
      return `${format(startDate, 'yyyy/MM/dd')} -`;
    }
    return '';
  }, [startDate, endDate]);

  const handleDatesChange = (dates: [Date | null, Date | null]) => {
    const [start, end] = dates;
    // 1クリック目: start 設定、2クリック目: end 設定
    onChange([start ?? null, end ?? null]);
    // end が選ばれた瞬間に displayValue を更新するため、open は閉じる
    if (start && end) {
      setIsOpen(false);
    } else {
      setIsOpen(true);
    }
  };

  const handleClear = () => {
    onChange([null, null]);
    setIsOpen(true);
  };

  return (
    <ReactDatePicker
      selectsRange
      startDate={startDate}
      endDate={endDate}
      onChange={(value: [Date | null, Date | null] | Date | null) => {
        if (Array.isArray(value)) {
          handleDatesChange(value);
        } else {
          onChange([value, null]);
          setIsOpen(true);
        }
      }}
      shouldCloseOnSelect={false}
      open={isOpen}
      onInputClick={() => setIsOpen(true)}
      onCalendarClose={() => {
        // 未確定のときは閉じない（制御下にあるため close 要求は無視される）
      }}
      onClickOutside={() => setIsOpen(false)}
      customInput={
        <InputButton
          value={displayValue}
          placeholder="期間を選択..."
          onClear={handleClear}
        />
      }
      dateFormat="yyyy/MM/dd"
      wrapperClassName="w-full"
      isClearable={false}
      showYearDropdown
      scrollableYearDropdown
      yearDropdownItemNumber={10}
      locale={ja}
      maxDate={new Date()}
    />
  );
}