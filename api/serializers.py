from rest_framework import serializers
from students.models import Student
from employees.models import Employee


def _validate_non_blank(value, field_label):
    """Strip whitespace and ensure a text field is not empty."""
    cleaned = value.strip()
    if not cleaned:
        raise serializers.ValidationError(f'{field_label} cannot be blank.')
    return cleaned


class StudentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Student
        fields = '__all__'

    def validate_student_id(self, value):
        if value <= 0:
            raise serializers.ValidationError('Student ID must be a positive integer.')
        qs = Student.objects.filter(student_id=value)
        if self.instance is not None:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError('A student with this Student ID already exists.')
        return value

    def validate_student_name(self, value):
        return _validate_non_blank(value, 'Student name')

    def validate_branch(self, value):
        return _validate_non_blank(value, 'Branch')


class EmployeeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Employee
        fields = '__all__'

    def validate_employee_id(self, value):
        if value <= 0:
            raise serializers.ValidationError('Employee ID must be a positive integer.')
        qs = Employee.objects.filter(employee_id=value)
        if self.instance is not None:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError('An employee with this Employee ID already exists.')
        return value

    def validate_employee_name(self, value):
        return _validate_non_blank(value, 'Employee name')

    def validate_designation(self, value):
        return _validate_non_blank(value, 'Designation')
